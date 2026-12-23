import {
  findNearestCellIndex,
  getBoardWidthWithin,
  getRectangleBoxStyle,
} from "@/games/shikaku/ui/board/board-geometry";

const board = { rows: 4, columns: 2 };

describe("findNearestCellIndex", () => {
  const bounds = { left: 10, top: 20, width: 100, height: 200 };

  const cases = [
    ["左上のマスの左上の角", 10, 20, 0],
    ["右の列のマスの中", 90, 95, 3],
    ["右下のマスの右下の角", 110, 220, 7],
    ["盤の左上の外", -30, -30, 0],
    ["盤の右の外", 300, 140, 5],
  ] as const;

  test.each(cases)(
    "%s から、そのマスか、いちばん近い端のマスを返すこと",
    (_, clientX, clientY, expected) => {
      const result = findNearestCellIndex(board, bounds, { clientX, clientY });

      expect(result).toBe(expected);
    },
  );
});

describe("getRectangleBoxStyle", () => {
  test("四角の場所と大きさを、行と列の数に対する割合にすること", () => {
    const result = getRectangleBoxStyle(board, {
      top: 1,
      left: 1,
      height: 2,
      width: 1,
    });

    expect(result).toEqual({
      top: "25%",
      left: "50%",
      height: "50%",
      width: "50%",
    });
  });
});

describe("getBoardWidthWithin", () => {
  test("置き場所の幅と、高さから求めた幅の小さい方にすること", () => {
    const result = getBoardWidthWithin(board, {
      width: "100cqw",
      height: "100cqh",
    });

    expect(result).toBe("min(100cqw, calc(100cqh * 2 / 4))");
  });
});
