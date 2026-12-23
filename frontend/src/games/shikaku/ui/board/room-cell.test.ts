import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";
import { drawShikakuRectangles } from "@/games/shikaku/puzzle/transitions";
import { isShikakuRoomCell } from "@/games/shikaku/ui/board/room-cell";

describe("isShikakuRoomCell", () => {
  const board = parseShikakuBoard(["2.3", "..."]);
  const rectangles = drawShikakuRectangles(board, [
    { top: 0, left: 0, height: 1, width: 2 },
    { top: 0, left: 2, height: 2, width: 1 },
  ]);
  const cases = [
    ["部屋の中", 1, true],
    ["赤い四角の中", 2, false],
    ["四角の無い", 3, false],
  ] as const;

  test.each(cases)("%s のマスを見分けること", (_, cellIndex, expected) => {
    const inRoom = isShikakuRoomCell(board, rectangles, cellIndex);

    expect(inRoom).toBe(expected);
  });
});
