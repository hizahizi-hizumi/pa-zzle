import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";
import { drawShikakuRectangles } from "@/games/shikaku/puzzle/transitions";
import { isWrappedShikakuCell } from "@/games/shikaku/ui/board/wrapped-cell";

describe("isWrappedShikakuCell", () => {
  const board = parseShikakuBoard(["2.3", "..."]);
  const rectangles = drawShikakuRectangles(board, [
    { top: 0, left: 0, height: 1, width: 2 },
    { top: 0, left: 2, height: 2, width: 1 },
  ]);
  const cases = [
    ["包んだ四角の中", 1, true],
    ["赤い四角の中", 2, false],
    ["四角の無い", 3, false],
  ] as const;

  test.each(cases)("%s のマスを見分けること", (_, cellIndex, expected) => {
    const wrapped = isWrappedShikakuCell(board, rectangles, cellIndex);

    expect(wrapped).toBe(expected);
  });
});
