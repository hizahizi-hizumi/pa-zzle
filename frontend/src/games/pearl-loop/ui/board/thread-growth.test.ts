import {
  getGrowingPath,
  orderDrawnCells,
} from "@/games/pearl-loop/ui/board/thread-growth";

function toPoint(cell: number) {
  return { x: cell % 10, y: Math.floor(cell / 10) };
}

/** 線が通る点。二次曲線の制御点は通らないので除く。 */
function listDrawnPoints(path: string) {
  return Array.from(
    path.matchAll(/(?:[ML]|Q\S+ \S+ )(\S+?) ([\d.-]+)/g),
    ([, x, y]) => ({ x: Number(x), y: Number(y) }),
  );
}

describe("orderDrawnCells", () => {
  test.each([
    [
      "順の入り混じった1続きの辺",
      [
        [2, 3],
        [0, 1],
        [1, 2],
      ],
      3,
      [0, 1, 2, 3],
    ],
    [
      "輪になった辺",
      [
        [0, 1],
        [1, 11],
        [10, 11],
        [0, 10],
      ],
      11,
      [10, 0, 1, 11],
    ],
    ["1本も無い辺", [], 0, []],
  ] as const)(
    "%s を、指に近い端が最後になるように並べること",
    (_, edges, nearest, expected) => {
      const cells = orderDrawnCells(edges, (cell) => Math.abs(cell - nearest));

      expect(cells).toEqual(expected);
    },
  );
});

describe("getGrowingPath", () => {
  test.each([
    ["引いた向きの糸", [0, 1, 2], "M0 0L0.85 0Q1 0 1.15 0L1.5 0"],
    ["逆の向きの糸", [2, 1, 0], "M1.5 0L1.15 0Q1 0 0.85 0L0 0"],
  ])("%s を、伸びた所までだけ描くこと", (_, cells, expected) => {
    const path = getGrowingPath(
      { cells, closed: false },
      { cells: [1, 2], tip: 0.5 },
      toPoint,
    );

    expect(path).toBe(expected);
  });

  test("閉じる前の輪を、伸びている先で途切れた1続きの糸として描くこと", () => {
    const path = getGrowingPath(
      { cells: [0, 1, 11, 10], closed: true },
      { cells: [10, 0], tip: 0.5 },
      toPoint,
    );

    expect(path.match(/M/g)).toHaveLength(1);
    expect(path).toMatch(/L0 0\.5$|^M0 0\.5/);
  });

  test.each([
    ["角で閉じる輪", [0, 1, 11, 10], true, [10, 0]],
    ["角で既にある糸の端につなぐ糸", [1, 0, 10, 11], false, [10, 0]],
  ])(
    "%s を、つながる直前から、丸い角の上で両側を迎え合わせること",
    (_, cells, closed, drawn) => {
      const path = getGrowingPath(
        { cells, closed },
        { cells: drawn, tip: 0.999 },
        toPoint,
      );

      // 丸い角の真ん中は、角のマスの中央から約 0.106 離れる。
      const nearestToCorner = Math.min(
        ...listDrawnPoints(path).map(({ x, y }) => Math.hypot(x, y)),
      );

      expect(nearestToCorner).toBeCloseTo(0.106, 2);
    },
  );

  test("伸びている所の無い糸を、描き終えた姿で描くこと", () => {
    const path = getGrowingPath(
      { cells: [5, 6], closed: false },
      { cells: [1, 2], tip: 0.5 },
      toPoint,
    );

    expect(path).toBe("M5 0L6 0");
  });
});
