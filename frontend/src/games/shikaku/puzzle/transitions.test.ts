import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";
import {
  drawShikakuRectangle,
  removeShikakuRectangleAt,
} from "@/games/shikaku/puzzle/transitions";

const board = parseShikakuBoard(["....", "....", "....", "....", "...."]);
const topLeft = { top: 0, left: 0, height: 2, width: 2 };
const topRight = { top: 0, left: 2, height: 2, width: 2 };
const bottom = { top: 4, left: 0, height: 1, width: 4 };
const rectangles = [topLeft, topRight, bottom];

describe("drawShikakuRectangle", () => {
  const separate = { top: 2, left: 0, height: 2, width: 4 };
  const overlapping = { top: 1, left: 1, height: 2, width: 2 };

  test("空いている所に引いた四角を足すこと", () => {
    const result = drawShikakuRectangle(board, rectangles, separate);

    expect(result).toEqual([topLeft, topRight, bottom, separate]);
  });

  test("重なる四角をすべて消し、重ならない四角を残すこと", () => {
    const result = drawShikakuRectangle(board, rectangles, overlapping);

    expect(result).toEqual([bottom, overlapping]);
  });

  const ignoredCases = [
    ["1マス", { top: 2, left: 0, height: 1, width: 1 }],
    ["盤面の外へ出る", { top: 2, left: 3, height: 1, width: 2 }],
    ["もうある四角と同じ", { ...topRight }],
  ] as const;

  test.each(ignoredCases)(
    "%s 四角を引いても、受け取った並びをそのまま返すこと",
    (_, drawn) => {
      const result = drawShikakuRectangle(board, rectangles, drawn);

      expect(result).toBe(rectangles);
    },
  );
});

describe("removeShikakuRectangleAt", () => {
  test("そのマスを含む四角だけを消すこと", () => {
    const result = removeShikakuRectangleAt(board, rectangles, 7);

    expect(result).toEqual([topLeft, bottom]);
  });

  test("四角の無いマスでは、受け取った並びをそのまま返すこと", () => {
    const result = removeShikakuRectangleAt(board, rectangles, 8);

    expect(result).toBe(rectangles);
  });
});
