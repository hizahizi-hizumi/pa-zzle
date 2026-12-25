import {
  type FleetPuzzleBoard,
  type FleetPuzzleGiven,
  type FleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  listFleetPuzzleBlockedShipNeighbors,
  listFleetPuzzleShipGroups,
  listFleetPuzzleShips,
  readFleetPuzzleShipCells,
} from "@/games/fleet-puzzle/puzzle/ships";

const markByNotation = { "#": "ship", "~": "water", ".": null } as const;

const emptyBoard = parseFleetPuzzleBoard("4x4|211|1111|1111|................");

/** `#` 船・`~` 海・`.` 空白の行を並べた盤面と、そこに重ねる見えている形。 */
function createSample(
  rows: readonly string[],
  givens: Readonly<Record<number, FleetPuzzleGiven>> = {},
): { board: FleetPuzzleBoard; marks: FleetPuzzleMarks } {
  return {
    board: {
      ...emptyBoard,
      givens: emptyBoard.givens.map(
        (_, cellIndex) => givens[cellIndex] ?? null,
      ),
    },
    marks: Array.from(
      rows.join(""),
      (notation) => markByNotation[notation as keyof typeof markByNotation],
    ),
  };
}

describe("readFleetPuzzleShipCells", () => {
  const cases = [
    [
      "まわりが空白の1マス",
      createSample(["....", ".#..", "....", "...."]),
      ["single"],
    ],
    [
      "まわりが空白の横の3マス",
      createSample(["....", "###.", "....", "...."]),
      ["left", "middle", "right"],
    ],
    [
      "片側だけが海の縦の3マス",
      createSample(["~...", "#...", "#...", "#..."]),
      ["top", "middle", "bottom"],
    ],
    [
      "斜めに接する1マスと2マス",
      createSample(["#...", ".##.", "....", "...."]),
      ["single", "left", "right"],
    ],
    [
      "直角に曲がった船",
      createSample(["##..", "#...", "....", "...."]),
      ["bent", "bent", "bent"],
    ],
    [
      "まわりが空白の、見えている左端と途中と1マスの船",
      createSample(["#...", "..#.", "....", "#..."], {
        0: "left",
        6: "middle",
        12: "single",
      }),
      ["left", "middle", "single"],
    ],
    [
      "見えている途中を端に持つ船",
      createSample(["##..", "....", "....", "...."], { 1: "middle" }),
      ["left", "middle"],
    ],
    [
      "見えている左端の、左に置いた船",
      createSample([".##.", "....", "....", "...."], { 2: "left" }),
      ["single", "left"],
    ],
  ] as const;

  test.each(cases)("%s の形を読むこと", (_, { board, marks }, expected) => {
    const result = readFleetPuzzleShipCells(board, marks);

    expect(
      result.flatMap((shipCell) => (shipCell ? [shipCell.shape] : [])),
    ).toEqual(expected);
  });

  describe("両端の先が海で、数字も合っている船の場合", () => {
    const { board, marks } = createSample(["....", ".##.", "....", "...."]);
    const closedBoard = { ...board, rowClues: [0, 2, 0, 0] };
    const closedMarks = marks.map((mark) => mark ?? "water");

    test("まわりが空白のときと同じ形を返すこと", () => {
      const result = readFleetPuzzleShipCells(closedBoard, closedMarks);

      expect(
        result.flatMap((shipCell) => (shipCell ? [shipCell.shape] : [])),
      ).toEqual(["left", "right"]);
    });
  });
});

describe("listFleetPuzzleShipGroups", () => {
  const { board, marks } = createSample(["##..", "..#.", "#.#.", "..#."], {
    6: "top",
    10: "bottom",
    0: "left",
  });
  const shipCells = readFleetPuzzleShipCells(board, marks);

  test("続いた船のマスを1隻にまとめ、斜めに接する船と、見えている端の先に置いた船は分けること", () => {
    const result = listFleetPuzzleShipGroups(board.size, shipCells);

    expect(result).toEqual([[0, 1], [6, 10], [8], [14]]);
  });
});

describe("listFleetPuzzleShips", () => {
  const cases = [
    [
      "両端が海と縁で決まった船",
      createSample(["##~.", "....", "....", "...."]),
      [{ cellIndices: [0, 1], complete: true }],
    ],
    [
      "まだ伸びるかもしれない船",
      createSample(["##..", "....", "....", "...."]),
      [{ cellIndices: [0, 1], complete: false }],
    ],
    [
      "両端の形が見えていて、まわりが空白の船",
      createSample(["....", ".##.", "....", "...."], {
        5: "left",
        6: "right",
      }),
      [{ cellIndices: [5, 6], complete: true }],
    ],
    [
      "続きがあるはずの左端だけが海に囲まれた船",
      createSample(["#~..", "~...", "....", "...."], { 0: "left" }),
      [{ cellIndices: [0], complete: false }],
    ],
    [
      "途中のマスが端で止まった船",
      createSample(["##~.", "....", "....", "...."], { 1: "middle" }),
      [{ cellIndices: [0, 1], complete: false }],
    ],
    [
      "直角に曲がった形と、離れた1マスの船",
      createSample(["##~.", "#~..", "~.~#", "...~"]),
      [{ cellIndices: [11], complete: false }],
    ],
  ] as const;

  test.each(cases)("%s を返すこと", (_, { board, marks }, expected) => {
    const result = listFleetPuzzleShips(board, marks);

    expect(result).toEqual(expected);
  });
});

describe("listFleetPuzzleBlockedShipNeighbors", () => {
  const surrounded = ["....", ".###", ".###", ".###"];
  const cases = [
    ["左端", "left", [9, 6, 14]],
    ["右端", "right", [11, 6, 14]],
    ["上端", "top", [6, 9, 11]],
    ["下端", "bottom", [14, 9, 11]],
    ["1マスの船", "single", [9, 11, 6, 14]],
    ["途中", "middle", []],
  ] as const;

  test.each(cases)(
    "見えている%sの、船が続かない向きで隣り合う船のマスを返すこと",
    (_, given, expected) => {
      const { board, marks } = createSample(surrounded, { 10: given });

      const result = listFleetPuzzleBlockedShipNeighbors(board, marks, 10);

      expect(result).toEqual(expected);
    },
  );
});
