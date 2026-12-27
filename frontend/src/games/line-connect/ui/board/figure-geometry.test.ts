import {
  describeLineConnectDashes,
  describeLineConnectThread,
} from "@/games/line-connect/ui/board/figure-geometry";

// 0 1 2
// 3 4 5
const board = { width: 3 };

describe("describeLineConnectThread", () => {
  const cases = [
    [
      "まっすぐな線の、マスの中心を順に結ぶ",
      [0, 1, 2],
      "M0.5 0.5L1.5 0.5L2.5 0.5",
    ],
    ["曲がるマスを直角に結ぶ", [0, 1, 4], "M0.5 0.5L1.5 0.5L1.5 1.5"],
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
      "M0.37 0.5L0.63 0.5M0.87 0.5L1.13 0.5M1.37 0.5L1.63 0.5",
    ],
    [
      "曲がるマスの点線を直角に曲げる",
      [0, 1, 4],
      {},
      "M0.37 0.5L0.63 0.5M0.87 0.5L1.13 0.5M1.37 0.5L1.5 0.5L1.5 0.63M1.5 0.87L1.5 1.13M1.5 1.37L1.5 1.63",
    ],
    [
      "握っている端のマスには置かず、手前の境で終える",
      [0, 1],
      { held: true },
      "M0.37 0.5L0.63 0.5M0.87 0.5L1 0.5",
    ],
  ] as const;

  test.each(cases)("%sこと", (_, path, options, expected) => {
    const dashes = describeLineConnectDashes(board, path, options);

    expect(dashes).toBe(expected);
  });
});
