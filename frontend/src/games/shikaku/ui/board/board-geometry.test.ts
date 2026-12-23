import {
  COUNT_TAG_FINGER_CLEARANCE_PX,
  COUNT_TAG_SIDE_PX,
  findTracedCellIndex,
  getBoardWidthWithin,
  getCountTagFingerClearance,
  getCountTagPosition,
  getRectangleBoxStyle,
  getRectangleViewBox,
  getSwellScale,
} from "@/games/shikaku/ui/board/board-geometry";

const board = { rows: 4, columns: 2 };
const rectangle = { top: 1, left: 1, height: 2, width: 1 };

describe("findTracedCellIndex", () => {
  const bounds = { left: 10, top: 20, width: 100, height: 200 };

  const startCases = [
    ["左上のマスの左上の角", 10, 20, 0],
    ["右の列のマスの中", 90, 95, 3],
    ["右下のマスの右下の角", 110, 220, 7],
    ["盤の左上の外", -30, -30, 0],
    ["盤の右の外", 300, 140, 5],
  ] as const;

  test.each(startCases)(
    "なぞり始めは、%s から、そのマスか、いちばん近い端のマスを返すこと",
    (_, clientX, clientY, expected) => {
      const result = findTracedCellIndex(
        board,
        bounds,
        { clientX, clientY },
        null,
      );

      expect(result).toBe(expected);
    },
  );

  const tracedCases = [
    ["境目を 0.14 マス越えた", 40, 77, 0],
    ["境目を 0.16 マス越えた", 40, 78, 2],
    ["縦と横の境目を一度に大きく越えた", 100, 160, 5],
    ["盤の下の外へ出た", 40, 900, 6],
  ] as const;

  test.each(tracedCases)(
    "左上のマスから%s点では、隣へ移るかを決めること",
    (_, clientX, clientY, expected) => {
      const result = findTracedCellIndex(
        board,
        bounds,
        { clientX, clientY },
        0,
      );

      expect(result).toBe(expected);
    },
  );
});

describe("getRectangleBoxStyle", () => {
  test("四角の場所と大きさを、行と列の数に対する割合にすること", () => {
    const result = getRectangleBoxStyle(board, rectangle);

    expect(result).toEqual({
      top: "25%",
      left: "50%",
      height: "50%",
      width: "50%",
    });
  });
});

describe("getRectangleViewBox", () => {
  test("盤面と同じ座標で、四角の範囲だけを映すこと", () => {
    const result = getRectangleViewBox(rectangle);

    expect(result).toBe("100 100 100 200");
  });
});

describe("getBoardWidthWithin", () => {
  test("置き場所の幅と、縁を除いた高さから求めた幅の小さい方にすること", () => {
    const result = getBoardWidthWithin(board, {
      width: "100cqw",
      height: "100cqh",
    });

    expect(result).toBe("min(100cqw, calc((100cqh - 20px) * 2 / 4))");
  });
});

describe("getCountTagPosition", () => {
  const cellSide = 32;
  const columns = 10;
  const clueCells = [4, 11, 14, 24, 25, 34, 35, 41, 46];
  const wideBoard = {
    columns,
    clues: Array.from({ length: 120 }, (_, cellIndex) =>
      clueCells.includes(cellIndex) ? 4 : null,
    ),
  };

  const cases = [
    ["下の段から上へ", { top: 5, left: 4, height: 4, width: 2 }, 54],
    ["数字のすぐ下で上へ", { top: 4, left: 4, height: 2, width: 2 }, 44],
    ["いちばん上の段まで上へ", { top: 0, left: 1, height: 5, width: 3 }, 1],
    ["2段目まで上へ", { top: 1, left: 4, height: 5, width: 1 }, 14],
    ["いちばん上の段を右端まで", { top: 0, left: 5, height: 1, width: 5 }, 9],
    ["いちばん上の段を左端まで", { top: 0, left: 0, height: 1, width: 5 }, 0],
    ["上から下へ", { top: 0, left: 1, height: 5, width: 3 }, 43],
    [
      "いちばん下の段で上から下へ",
      { top: 10, left: 4, height: 2, width: 3 },
      116,
    ],
  ] as const;

  test.each(cases)(
    "%sなぞるとき、札を盤の幅の中で四角の上の外の、数字の無い所に出し、指から離すこと",
    (_, draft, fingerCellIndex) => {
      const tag = getCountTagPosition(
        wideBoard,
        draft,
        fingerCellIndex,
        cellSide,
      );

      const clearance = getCountTagFingerClearance(
        tag,
        wideBoard,
        fingerCellIndex,
        cellSide,
      );
      const column = Math.floor(tag.left / cellSide);
      const row = Math.floor(tag.top / cellSide);
      expect(clearance).toBeGreaterThanOrEqual(COUNT_TAG_FINGER_CLEARANCE_PX);
      expect(tag.top + COUNT_TAG_SIDE_PX).toBeLessThan(draft.top * cellSide);
      expect(row < 0 || wideBoard.clues[row * columns + column] === null).toBe(
        true,
      );
      expect(tag.left).toBeGreaterThanOrEqual(0);
      expect(tag.left + COUNT_TAG_SIDE_PX).toBeLessThanOrEqual(
        columns * cellSide,
      );
    },
  );

  test("四角の上の中央のマスが空いていて指から離れていれば、そこに出すこと", () => {
    const tag = getCountTagPosition(
      wideBoard,
      { top: 6, left: 7, height: 4, width: 1 },
      97,
      cellSide,
    );

    expect(tag).toEqual({ left: 7 * cellSide + 2, top: 5 * cellSide + 2 });
  });
});

describe("getSwellScale", () => {
  const cases = [
    ["小さな四角", { offsetWidth: 80, offsetHeight: 40 }, 1.6],
    ["広い盤の横いっぱいの四角", { offsetWidth: 672, offsetHeight: 56 }, 8],
    ["広い盤の縦いっぱいの四角", { offsetWidth: 56, offsetHeight: 800 }, 8],
  ] as const;

  test.each(cases)(
    "%s を、盤の縁を越えない幅だけ広げること",
    (_, element, expected) => {
      const scale = getSwellScale(element);

      const longSide = Math.max(element.offsetWidth, element.offsetHeight);
      expect(((scale - 1) * longSide) / 2).toBeCloseTo(expected);
    },
  );
});
