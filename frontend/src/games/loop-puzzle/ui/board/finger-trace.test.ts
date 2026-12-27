import {
  canSwipeFromDot,
  findSwipedDots,
  hasLeftDot,
  listDotsToward,
  listTracedDots,
  TRACE_ADVANCE,
  TRACE_RELEASE_ADVANCE,
} from "@/games/loop-puzzle/ui/board/finger-trace";

/** 点は1段に4つずつ、左上から 0〜11。 */
const grid = { columns: 3, rows: 2 };

describe("listDotsToward", () => {
  test.each([
    ["隣の点の手前", { x: 0.6, y: 0 }, TRACE_ADVANCE, []],
    ["隣の点へ移る所", { x: 0.66, y: 0 }, TRACE_ADVANCE, [1]],
    ["離したときに移る所", { x: 0.51, y: 0 }, TRACE_RELEASE_ADVANCE, [1]],
    [
      "離したときの、2点のちょうど間",
      { x: 0.5, y: 0 },
      TRACE_RELEASE_ADVANCE,
      [],
    ],
    ["横より縦へ大きく動いた所", { x: 0.6, y: 0.7 }, TRACE_ADVANCE, [4]],
    ["2つ先の点", { x: 2, y: 0 }, TRACE_ADVANCE, [1, 2]],
    ["盤の外", { x: 0, y: -0.9 }, TRACE_ADVANCE, []],
  ])("%s まで動いたときに進む点を返すこと", (_, point, advance, expected) => {
    const dots = listDotsToward(grid, 0, point, advance);

    expect(dots).toEqual(expected);
  });
});

describe("findSwipedDots", () => {
  test.each([
    ["点から右へ短く", { x: 1, y: 1 }, { x: 1.48, y: 1.1 }, [5, 6]],
    ["点から上へ短く", { x: 1.1, y: 1 }, { x: 1, y: 0.6 }, [5, 1]],
    ["辺の途中から左へ", { x: 0.45, y: 0 }, { x: 0.05, y: 0.1 }, [1, 0]],
    ["辺の終わり寄りから右へ", { x: 0.55, y: 0 }, { x: 0.9, y: 0 }, [0, 1]],
    ["斜めに動いて向きが決まらない", { x: 1, y: 1 }, { x: 1.4, y: 1.3 }, null],
    ["盤の外へ", { x: 0, y: 1 }, { x: -0.45, y: 1 }, null],
  ] as const)("%s なぞった1本を返すこと", (_, from, to, expected) => {
    const dots = findSwipedDots(grid, from, to);

    expect(dots).toEqual(expected);
  });
});

describe("listTracedDots", () => {
  test("1回で遠くへ動いても、間の点を順に通ること", () => {
    const dots = listTracedDots(grid, 0, { x: 0, y: 0 }, { x: 3, y: 0 });

    expect(dots).toEqual([1, 2, 3]);
  });

  test("盤の外へはみ出したまま動いても、端の点をたどること", () => {
    const dots = listTracedDots(grid, 0, { x: 0, y: -0.4 }, { x: 2, y: -0.9 });

    expect(dots).toEqual([1, 2]);
  });

  test("来た道を戻ると、前の点へ戻ること", () => {
    const dots = listTracedDots(grid, 2, { x: 2, y: 0 }, { x: 1.2, y: 0 });

    expect(dots).toEqual([1]);
  });
});

describe("canSwipeFromDot", () => {
  test.each([
    ["点の近く", { x: 0.3, y: 0.1 }, true],
    ["辺の中ほど", { x: 0.45, y: 0 }, false],
    ["盤の外側へ外れた、点の近く", { x: 0.1, y: -0.45 }, true],
  ])("%s から押し始めた短い動きを判定すること", (_, point, expected) => {
    const canSwipe = canSwipeFromDot(grid, 0, point);

    expect(canSwipe).toBe(expected);
  });
});

describe("hasLeftDot", () => {
  test.each([
    ["点の近く", { x: 0.4, y: 0.5 }, false],
    ["点から離れた所", { x: 0.1, y: 0.7 }, true],
  ])("%s を判定すること", (_, point, expected) => {
    const left = hasLeftDot(grid, 0, point);

    expect(left).toBe(expected);
  });
});
