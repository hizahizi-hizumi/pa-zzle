import {
  describeLineConnectDashes,
  describeLineConnectThread,
} from "@/games/line-connect/ui/board/figure-geometry";

// 0 1 2
// 3 4 5
const board = { width: 3 };

describe("describeLineConnectThread", () => {
  const cases = [
    ["まっすぐな線を、両端のマスの中心だけで結ぶ", [0, 1, 2], "M50 50L250 50"],
    [
      "曲がるマスの角を曲線で丸める",
      [0, 1, 4],
      "M50 50L118 50A32 32 0 0 1 150 82L150 150",
    ],
  ] as const;

  test.each(cases)("%sこと", (_, path, expected) => {
    const thread = describeLineConnectThread(board, path);

    expect(thread).toBe(expected);
  });
});

describe("describeLineConnectDashes", () => {
  const cases = [
    [
      "まっすぐな線の、マスのまん中と境に1つずつ置く",
      [0, 1],
      {},
      "M0.41 0.5L0.59 0.5M0.91 0.5L1.09 0.5M1.41 0.5L1.59 0.5",
    ],
    [
      "曲がるマスの点線を曲げる",
      [0, 1, 4],
      {},
      "M0.41 0.5L0.59 0.5M0.91 0.5L1.09 0.5M1.38 0.5Q1.5 0.5 1.5 0.62M1.5 0.91L1.5 1.09M1.5 1.41L1.5 1.59",
    ],
    [
      "握っている端のマスには置かず、手前の境で終える",
      [0, 1],
      { held: true },
      "M0.41 0.5L0.59 0.5M0.91 0.5L1 0.5",
    ],
  ] as const;

  test.each(cases)("%sこと", (_, path, options, expected) => {
    const dashes = describeLineConnectDashes(board, path, options);

    expect(dashes).toBe(expected);
  });
});
