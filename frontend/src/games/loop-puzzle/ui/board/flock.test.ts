import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import { placeFlock } from "@/games/loop-puzzle/ui/board/flock";

function listFlockCells(rows: readonly string[], enclosed: readonly number[]) {
  const board = parseLoopPuzzleBoard(rows);
  return placeFlock(board, createLoopPuzzleEnclosingLines(board, enclosed)).map(
    ({ cell }) => cell,
  );
}

describe("placeFlock", () => {
  test("羊を、輪の中の数字の無いマスにだけ置くこと", () => {
    const enclosed = [0, 1, 2, 4, 5, 6, 8, 9, 10];

    const cells = listFlockCells(["2.1.", "....", ".0..", "...."], enclosed);

    const openEnclosedCells = enclosed.filter(
      (cell) => ![0, 2, 9].includes(cell),
    );
    expect(cells.length).toBeGreaterThan(0);
    expect(openEnclosedCells).toEqual(expect.arrayContaining(cells));
  });

  test("数字の無いマスが輪の中に無くても、1匹は入れること", () => {
    const cells = listFlockCells(["3.", "3."], [0]);

    expect(cells).toEqual([0]);
  });
});
