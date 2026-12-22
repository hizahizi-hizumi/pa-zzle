import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import {
  deduceNurikabeTutorialCells,
  listNurikabeTutorialReachingClues,
} from "@/games/nurikabe/tutorial/tutorial-deductions";

describe("deduceNurikabeTutorialCells", () => {
  const cases = [
    [
      "数のそろった島の上下左右を海",
      ["1..", "..5", "..."],
      { cellIndex: 3, cell: "sea", reading: "size", reasonCellIndices: [0] },
    ],
    [
      "2つの島にはさまれたマスを海",
      ["3.3", "...", "..."],
      {
        cellIndex: 1,
        cell: "sea",
        reading: "between",
        reasonCellIndices: [0, 2],
      },
    ],
    [
      "ほかの海へ伸ばせる所が1つだけの海の先を海",
      ["#.7", "7#."],
      {
        cellIndex: 1,
        cell: "sea",
        reading: "connected",
        reasonCellIndices: [0],
      },
    ],
    [
      "印の数も入れて、どの数字の島も届かないマスを海",
      ["3+..", "####"],
      {
        cellIndex: 3,
        cell: "sea",
        reading: "reach",
        reasonCellIndices: [0, 1, 2],
      },
    ],
    [
      "海にすると2×2の四角になるマスを島",
      ["#..", "##3"],
      {
        cellIndex: 1,
        cell: "island",
        reading: "block",
        reasonCellIndices: [0, 3, 4],
      },
    ],
    [
      "数字に足りない島を伸ばせる、ただ1つのマスを島",
      ["3+.", "###"],
      {
        cellIndex: 2,
        cell: "island",
        reading: "growth",
        reasonCellIndices: [0, 1],
      },
    ],
  ] as const;

  test.each(cases)("%sと決めること", (_, rows, expected) => {
    const { clueGrid, board } = parseNurikabePosition(rows);

    const deductions = deduceNurikabeTutorialCells(clueGrid, board);

    expect(deductions).toContainEqual(expected);
  });

  test("数字から離れた島の印を通って届くマスを、届かないと決めないこと", () => {
    const { clueGrid, board } = parseNurikabePosition(["4.+.."]);

    const deductions = deduceNurikabeTutorialCells(clueGrid, board);

    expect(
      deductions.flatMap(({ cellIndex, reading }) =>
        reading === "reach" ? [cellIndex] : [],
      ),
    ).toEqual([4]);
  });

  test("盤面に印が無い島のマスを、決まったとみなして読み進めないこと", () => {
    const { clueGrid, board } = parseNurikabePosition([
      "2..##",
      "...#1",
      "..3.#",
      "3.###",
      "..#1#",
    ]);

    const deductions = deduceNurikabeTutorialCells(clueGrid, board);

    expect(
      deductions.map(({ cellIndex, reading }) => [cellIndex, reading]),
    ).toEqual([[13, "block"]]);
  });
});

describe("listNurikabeTutorialReachingClues", () => {
  test("そのマスまで広がれる島の数字だけを返すこと", () => {
    const { clueGrid, board } = parseNurikabePosition(["3...2"]);

    const clues = [1, 2, 3].map((cellIndex) =>
      listNurikabeTutorialReachingClues(clueGrid, board, cellIndex),
    );

    expect(clues).toEqual([[3], [3], [2]]);
  });
});
