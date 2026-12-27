import {
  CROSS,
  LINE,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import {
  readLoopPuzzleEarlyLoops,
  readLoopPuzzleLinkedCells,
} from "@/games/loop-puzzle/problem/generation/loop-reading";
import { parseLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import { measureLoopPuzzleReadingSoundness } from "@/games/loop-puzzle/problem/generation/reading-soundness.test-support";

/** 横の辺は 0〜5、縦の辺は 6〜11。左上のマスの辺は 0・7・2・6。 */
const board = parseLoopPuzzleReadingBoard(["..", ".."]);

function markEdges(lines: readonly number[], crosses: readonly number[]) {
  const marks = new Uint8Array(board.grid.edgeCount);
  for (const edge of lines) {
    marks[edge] = LINE;
  }
  for (const edge of crosses) {
    marks[edge] = CROSS;
  }
  return marks;
}

describe("readLoopPuzzleLinkedCells", () => {
  test.each([
    [
      "4辺が一緒に線か × になるマスの、4辺を × にすること",
      [5, 11],
      [1, 3, 10, 9],
      [0, 7, 2, 6],
    ],
    ["つながりが足りないマスでは、何も決めないこと", [5, 11], [1], []],
    ["その輪だけで完成するマスでは、何も決めないこと", [], [1, 3, 9, 10], []],
  ])("%s", (_, lines, crosses, expected) => {
    const found = readLoopPuzzleLinkedCells(board, markEdges(lines, crosses));

    expect(found.toSorted()).toEqual(expected.toSorted());
  });

  test("× にした辺が、途中の盤面に合う答えの全部と食い違わないこと", () => {
    const { wrongCount, helpfulCount } = measureLoopPuzzleReadingSoundness(
      (current, marks) => ({
        lines: [],
        crosses: readLoopPuzzleLinkedCells(current, marks),
      }),
    );

    expect(wrongCount).toBe(0);
    expect(helpfulCount).toBeGreaterThan(10);
  });
});

describe("readLoopPuzzleEarlyLoops", () => {
  test("× にした辺が、途中の盤面に合う答えの全部と食い違わないこと", () => {
    const { wrongCount, helpfulCount } = measureLoopPuzzleReadingSoundness(
      function readCrosses(current, marks) {
        const result = readLoopPuzzleEarlyLoops(current, marks);
        return {
          lines: [],
          crosses: result.status === "read" ? result.crosses : [],
        };
      },
    );

    expect(wrongCount).toBe(0);
    expect(helpfulCount).toBeGreaterThan(10);
  });
});
