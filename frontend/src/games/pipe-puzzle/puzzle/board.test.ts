import {
  findPipePuzzleNeighborCell,
  getPipePuzzleCellPosition,
  getPipePuzzleSourceCell,
} from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";

const { board } = parsePipePuzzleGrid(["┌─╴", "╵└╴"]);

describe("getPipePuzzleCellPosition", () => {
  test("左上から右へ数えた番号を、行と列に直すこと", () => {
    const position = getPipePuzzleCellPosition(board, 5);

    expect(position).toEqual({ row: 1, column: 2 });
  });
});

describe("findPipePuzzleNeighborCell", () => {
  const cases = [
    ["上の隣", 4, "up", 1],
    ["右の隣", 3, "right", 4],
    ["下の隣", 2, "down", 5],
    ["左の隣", 1, "left", 0],
    ["上の端の外では、向かいの端でなく null", 0, "up", null],
    ["右の端の外では、次の行の左端でなく null", 2, "right", null],
    ["下の端の外では null", 5, "down", null],
    ["左の端の外では、前の行の右端でなく null", 3, "left", null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, cellIndex, direction, expected) => {
    const neighbor = findPipePuzzleNeighborCell(board, cellIndex, direction);

    expect(neighbor).toBe(expected);
  });
});

describe("getPipePuzzleSourceCell", () => {
  const cases = [
    ["5列×5行", 5, 5, 12],
    ["7列×9行", 7, 9, 31],
    ["8列×10行", 8, 10, 44],
  ] as const;

  test.each(cases)(
    "%sの盤で、列数と行数の半分を切り捨てたマスを返すこと",
    (_, columns, rows, expected) => {
      const sourceCell = getPipePuzzleSourceCell({ columns, rows });

      expect(sourceCell).toBe(expected);
    },
  );
});
