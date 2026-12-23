import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";
import {
  drawShikakuRectangle,
  drawShikakuRectangles,
  findRemovedShikakuRectangle,
  removeShikakuRectangleAt,
} from "@/games/shikaku/puzzle/transitions";

const board = parseShikakuBoard(["4...", "...4", "..8.", "....", ".4.."]);
const topLeft = { top: 0, left: 0, height: 2, width: 2 };
const topRight = { top: 0, left: 2, height: 2, width: 2 };
const bottom = { top: 4, left: 0, height: 1, width: 4 };
const rectangles = drawShikakuRectangles(board, [topLeft, topRight, bottom]);
const [wrappedTopLeft, wrappedTopRight, wrappedBottom] = rectangles;

describe("drawShikakuRectangle", () => {
  const middle = { top: 2, left: 0, height: 2, width: 4 };
  const overlapping = { top: 1, left: 1, height: 2, width: 2 };

  test("空いている所に引いた合う四角を、接する包みと違う種類で足し、ほかの包みを変えないこと", () => {
    const result = drawShikakuRectangle(board, rectangles, middle);

    expect(result).toEqual([
      wrappedTopLeft,
      wrappedTopRight,
      wrappedBottom,
      { ...middle, wrapIndex: 2 },
    ]);
  });

  test("重なる四角をすべて消して重ならない四角を残し、反した四角は包まないこと", () => {
    const result = drawShikakuRectangle(board, rectangles, overlapping);

    expect(result).toEqual([
      wrappedBottom,
      { ...overlapping, wrapIndex: null },
    ]);
  });

  const ignoredCases = [
    ["1マス", { top: 2, left: 0, height: 1, width: 1 }],
    ["盤面の外へ出る", { top: 2, left: 3, height: 1, width: 2 }],
    ["もうある四角と同じ", topRight],
  ] as const;

  test.each(ignoredCases)(
    "%s 四角を引いても、受け取った並びをそのまま返すこと",
    (_, drawn) => {
      const result = drawShikakuRectangle(board, rectangles, drawn);

      expect(result).toBe(rectangles);
    },
  );
});

describe("drawShikakuRectangles", () => {
  test("順に引いたときと同じ盤面にすること", () => {
    const result = drawShikakuRectangles(board, [topLeft, topRight]);

    expect(result).toEqual([
      { ...topLeft, wrapIndex: 0 },
      { ...topRight, wrapIndex: 1 },
    ]);
  });
});

describe("removeShikakuRectangleAt", () => {
  test("そのマスを含む四角だけを消すこと", () => {
    const result = removeShikakuRectangleAt(board, rectangles, 7);

    expect(result).toEqual([wrappedTopLeft, wrappedBottom]);
  });

  test("四角の無いマスでは、受け取った並びをそのまま返すこと", () => {
    const result = removeShikakuRectangleAt(board, rectangles, 8);

    expect(result).toBe(rectangles);
  });
});

describe("findRemovedShikakuRectangle", () => {
  const cases = [
    ["四角が消えた", 7, rectangles[1]],
    ["何も消えていない", 8, null],
  ] as const;

  test.each(cases)(
    "%s盤面から、消えた四角を見つけること",
    (_, cellIndex, expected) => {
      const after = removeShikakuRectangleAt(board, rectangles, cellIndex);

      const removed = findRemovedShikakuRectangle(rectangles, after);

      expect(removed).toBe(expected);
    },
  );
});
