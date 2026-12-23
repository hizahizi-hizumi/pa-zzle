import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import {
  deduceNurikabeTutorialCells,
  listNurikabeTutorialReachingClues,
} from "@/games/nurikabe/tutorial/tutorial-deductions";

describe("deduceNurikabeTutorialCells", () => {
  const cases = [
    [
      "数のそろった庭の上下左右を壁",
      ["1..", "..5", "..."],
      { cellIndex: 3, cell: "sea", reading: "size", reasonCellIndices: [0] },
    ],
    [
      "2つの庭にはさまれたマスを壁",
      ["3.3", "...", "..."],
      {
        cellIndex: 1,
        cell: "sea",
        reading: "between",
        reasonCellIndices: [0, 2],
      },
    ],
    [
      "ほかの壁へ伸ばせる所が1つだけの壁の先を壁",
      ["#.7", "7#."],
      {
        cellIndex: 1,
        cell: "sea",
        reading: "connected",
        reasonCellIndices: [0],
      },
    ],
    [
      "印の数も入れて、どの数字の庭も届かないマスを壁",
      ["3+..", "####"],
      {
        cellIndex: 3,
        cell: "sea",
        reading: "reach",
        reasonCellIndices: [0, 1, 2],
      },
    ],
    [
      "壁にすると2×2の四角になるマスを庭",
      ["#..", "##3"],
      {
        cellIndex: 1,
        cell: "island",
        reading: "block",
        reasonCellIndices: [0, 3, 4],
      },
    ],
    [
      "数字に足りない庭を広げられる、ただ1つのマスを庭",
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

  test("数字から離れた庭の印を通って届くマスを、届かないと決めないこと", () => {
    const { clueGrid, board } = parseNurikabePosition(["4.+.."]);

    const deductions = deduceNurikabeTutorialCells(clueGrid, board);

    expect(
      deductions.flatMap(({ cellIndex, reading }) =>
        reading === "reach" ? [cellIndex] : [],
      ),
    ).toEqual([4]);
  });

  test("盤面に印が無い庭のマスを、決まったとみなして読み進めないこと", () => {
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
  test("そのマスまで広がれる庭の数字だけを返すこと", () => {
    const { clueGrid, board } = parseNurikabePosition(["3...2"]);

    const clues = [1, 2, 3].map((cellIndex) =>
      listNurikabeTutorialReachingClues(clueGrid, board, cellIndex),
    );

    expect(clues).toEqual([[3], [3], [2]]);
  });
});
