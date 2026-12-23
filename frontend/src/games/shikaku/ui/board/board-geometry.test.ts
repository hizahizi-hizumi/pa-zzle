import {
  COUNT_TAG_FINGER_CLEARANCE_PX,
  COUNT_TAG_HEIGHT_PX,
  COUNT_TAG_WIDTH_PX,
  findTracedCellIndex,
  getBoardWidthWithin,
  getCountTagPosition,
  getRectangleBoxStyle,
  getRectangleViewBox,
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
  const cellSide = 34;
  const wideBoard = { columns: 10 };

  /** 指のマスの中と、移らずにいられる外側のうち、札にいちばん近い点と札の間。 */
  function getFingerDistance(
    tag: { left: number; bottom: number },
    fingerCellIndex: number,
  ): number {
    const reach = 0.15 * cellSide;
    const column = fingerCellIndex % wideBoard.columns;
    const top =
      Math.floor(fingerCellIndex / wideBoard.columns) * cellSide - reach;
    const left = column * cellSide - reach;
    const right = (column + 1) * cellSide + reach;
    const horizontal = Math.max(
      0,
      left - (tag.left + COUNT_TAG_WIDTH_PX),
      tag.left - right,
    );
    return Math.hypot(horizontal, Math.max(0, top - tag.bottom));
  }

  const cases = [
    ["下の段から上へ", { top: 5, left: 4, height: 4, width: 2 }, 54],
    ["いちばん上の段まで上へ", { top: 0, left: 1, height: 5, width: 3 }, 1],
    ["2段目まで上へ", { top: 1, left: 4, height: 5, width: 1 }, 14],
    ["いちばん上の段を右端まで", { top: 0, left: 5, height: 1, width: 5 }, 9],
    ["いちばん上の段を左端まで", { top: 0, left: 0, height: 1, width: 5 }, 0],
    ["上から下へ", { top: 0, left: 1, height: 5, width: 3 }, 43],
  ] as const;

  test.each(cases)(
    "%sなぞるとき、札を盤の幅の中で四角の上の外に出し、指から離すこと",
    (_, draft, fingerCellIndex) => {
      const tag = getCountTagPosition(
        wideBoard,
        draft,
        fingerCellIndex,
        cellSide,
      );
      const distance = getFingerDistance(tag, fingerCellIndex);

      expect(distance).toBeGreaterThanOrEqual(
        COUNT_TAG_FINGER_CLEARANCE_PX - 0.001,
      );
      expect(tag.bottom).toBeLessThan(draft.top * cellSide);
      expect(tag.bottom).toBeGreaterThanOrEqual(-COUNT_TAG_HEIGHT_PX);
      expect(tag.left).toBeGreaterThanOrEqual(0);
      expect(tag.left + COUNT_TAG_WIDTH_PX).toBeLessThanOrEqual(
        wideBoard.columns * cellSide,
      );
    },
  );
});
