import {
  describeLineConnectStitches,
  describeLineConnectThread,
  getLineConnectHeadAngle,
} from "@/games/line-connect/ui/board/figure-geometry";

// 0 1 2
// 3 4 5
const board = { width: 3 };

describe("describeLineConnectThread", () => {
  const cases = [
    [
      "まっすぐな線を、両端のマスの中心だけで結ぶ",
      [0, 1, 2],
      "M0.5 0.5L2.5 0.5",
    ],
    [
      "曲がるマスの角を丸める",
      [0, 1, 4],
      "M0.5 0.5L1.22 0.5Q1.5 0.5 1.5 0.78L1.5 1.5",
    ],
  ] as const;

  test.each(cases)("%sこと", (_, path, expected) => {
    const thread = describeLineConnectThread(board, path);

    expect(thread).toBe(expected);
  });
});

describe("describeLineConnectStitches", () => {
  const shape = { interval: 0.5, offset: 0.25, reach: 0.2, slant: 0.1 };

  test("まっすぐな線に、等しい間隔で斜めの刺し目を並べること", () => {
    const stitches = describeLineConnectStitches(board, [0, 1], shape);

    expect(stitches).toBe("M0.650 0.300L0.850 0.700M1.150 0.300L1.350 0.700");
  });

  test("曲がる線でも、刺し目をマスの外へ出さないこと", () => {
    const stitches = describeLineConnectStitches(board, [0, 1, 4], {
      ...shape,
      interval: 0.1,
    });
    const coordinates = stitches.match(/[\d.]+/g)!.map(Number);

    expect(Math.min(...coordinates)).toBeGreaterThan(0);
    expect(Math.max(...coordinates)).toBeLessThan(2);
  });
});

describe("getLineConnectHeadAngle", () => {
  const cases = [
    ["右", [0, 1], 0],
    ["下", [1, 4], 90],
    ["左", [2, 1], 180],
    ["上", [4, 1], -90],
  ] as const;

  test.each(cases)("%sへ進んだ先端の角度を返すこと", (_, path, expected) => {
    const angle = getLineConnectHeadAngle(board, path);

    expect(angle).toBe(expected);
  });
});
