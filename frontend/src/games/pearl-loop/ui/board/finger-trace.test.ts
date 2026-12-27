import {
  canSwipeFrom,
  findSwipedCells,
  listReleasedCells,
  listTracedCells,
} from "@/games/pearl-loop/ui/board/finger-trace";

/** 上の段が 0〜3、下の段が 4〜7。 */
const grid = { columns: 4, rows: 2 };
const firstCell = { x: 0.5, y: 0.5 };

describe("listTracedCells", () => {
  test.each([
    ["0.65 マスを超えない動きでは移らない", { x: 1.14, y: 0.5 }, []],
    ["0.65 マスを超えると隣へ移る", { x: 1.16, y: 0.5 }, [1]],
    ["速い動きでも間のマスを順に通る", { x: 3.5, y: 0.5 }, [1, 2, 3]],
    ["縦の動きで下の段へ移る", { x: 0.5, y: 1.5 }, [4]],
    ["盤の外へ出ても端のマスに残る", { x: 0.5, y: -0.5 }, []],
  ])("%sこと", (_, to, expected) => {
    const cells = listTracedCells(grid, 0, firstCell, to);

    expect(cells).toEqual(expected);
  });

  describe("隣へ移った後に、境目の上で行き来した場合", () => {
    const wobbles = [
      { x: 0.95, y: 0.5 },
      { x: 1.05, y: 0.5 },
      { x: 0.9, y: 0.5 },
    ];

    test("元のマスへ戻らないこと", () => {
      const cells = wobbles.flatMap((point, index) =>
        listTracedCells(grid, 1, wobbles[index - 1] ?? point, point),
      );

      expect(cells).toEqual([]);
    });
  });
});

describe("listReleasedCells", () => {
  test.each([
    ["半マスを超えていれば隣へ移る", { x: 1.02, y: 0.5 }, [1]],
    ["半マスに届かなければ移らない", { x: 0.98, y: 0.5 }, []],
  ])("離した所が%sこと", (_, point, expected) => {
    const cells = listReleasedCells(grid, 0, point);

    expect(cells).toEqual(expected);
  });
});

describe("findSwipedCells", () => {
  test.each([
    ["右への短い動き", { x: 0.8, y: 0.5 }, { x: 1.2, y: 0.55 }, [0, 1]],
    ["左への短い動き", { x: 1.2, y: 0.5 }, { x: 0.8, y: 0.5 }, [1, 0]],
    ["下への短い動き", { x: 2.5, y: 0.7 }, { x: 2.5, y: 1.2 }, [2, 6]],
    ["斜めの動き", { x: 0.8, y: 0.8 }, { x: 1.2, y: 1.2 }, null],
    ["盤の外へ向かう動き", { x: 0.5, y: 0.6 }, { x: 0.5, y: 0.1 }, null],
  ])("%sが指すマスを返すこと", (_, from, to, expected) => {
    const cells = findSwipedCells(grid, from, to);

    expect(cells).toEqual(expected);
  });
});

describe("canSwipeFrom", () => {
  test.each([
    ["マスの中央の近く", { x: 0.84, y: 0.5 }, true],
    ["境目の近く", { x: 0.86, y: 0.5 }, false],
    ["盤の外側の、端のマスの横", { x: -0.4, y: 0.5 }, true],
  ])(
    "%sから始めた短い動きを、なぞりとみなすかを決めること",
    (_, point, expected) => {
      const swipable = canSwipeFrom(grid, point);

      expect(swipable).toBe(expected);
    },
  );
});
