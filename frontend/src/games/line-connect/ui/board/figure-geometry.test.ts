import {
  describeLineConnectRunningStitches,
  describeLineConnectSeams,
  describeLineConnectThread,
  describeLineConnectThreadPiece,
  getLineConnectHeadAngle,
  LINE_CONNECT_TIGHT_THREAD_WIDTH,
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
      "曲がるマスの角を曲線で丸める",
      [0, 1, 4],
      "M0.5 0.5L1.2 0.5Q1.5 0.5 1.5 0.8L1.5 1.5",
    ],
  ] as const;

  test.each(cases)("%sこと", (_, path, expected) => {
    const thread = describeLineConnectThread(board, path);

    expect(thread).toBe(expected);
  });

  test("渡した長さだけ、最後のマスの中心の手前で終えること", () => {
    const thread = describeLineConnectThread(board, [0, 1, 2], 0.5);

    expect(thread).toBe("M0.5 0.5L2 0.5");
  });
});

describe("describeLineConnectThreadPiece", () => {
  const cases = [
    ["始めのマスを、中心から境まで", 0, "M0.5 0.5L1.02 0.5"],
    [
      "途中のマスを、境から境まで",
      1,
      "M0.98 0.5L1.2 0.5Q1.5 0.5 1.5 0.8L1.5 1.02",
    ],
    ["終わりのマスを、境から中心まで", 2, "M1.5 0.98L1.5 1.5"],
  ] as const;

  test.each(cases)("%s描くこと", (_, index, expected) => {
    const piece = describeLineConnectThreadPiece(board, [0, 1, 4], index);

    expect(piece).toBe(expected);
  });
});

describe("describeLineConnectRunningStitches", () => {
  const cases = [
    [
      "まっすぐな線の、マスのまん中と境に1目ずつ置く",
      [0, 1],
      {},
      "M0.41 0.5L0.59 0.5M0.91 0.5L1.09 0.5M1.41 0.5L1.59 0.5",
    ],
    [
      "曲がるマスの目を曲げる",
      [0, 1, 4],
      {},
      "M0.41 0.5L0.59 0.5M0.91 0.5L1.09 0.5M1.38 0.5Q1.5 0.5 1.5 0.62M1.5 0.91L1.5 1.09M1.5 1.41L1.5 1.59",
    ],
    [
      "握っている端のマスには目を置かず、手前の境で終える",
      [0, 1],
      { held: true },
      "M0.41 0.5L0.59 0.5M0.91 0.5L1 0.5",
    ],
  ] as const;

  test.each(cases)("%sこと", (_, path, options, expected) => {
    const stitches = describeLineConnectRunningStitches(board, path, options);

    expect(stitches).toBe(expected);
  });
});

describe("describeLineConnectSeams", () => {
  test("まっすぐなマスに4本、曲がるマスに斜めの1本と先の境の1本を置くこと", () => {
    const straight = describeLineConnectSeams(board, [0, 1, 2]);
    const corner = describeLineConnectSeams(board, [0, 1, 4]);
    const counts = [straight, corner].map((seams) =>
      seams.map((seam) => seam.split("M").length - 1),
    );

    expect(counts).toEqual([
      [1, 4, 0],
      [1, 2, 0],
    ]);
  });

  test("曲がり角の目の境を、締まった線の太さの中に収めること", () => {
    const [, corner] = describeLineConnectSeams(board, [0, 1, 4]);
    const [from, to] = corner!
      .split("M")[1]!
      .split("L")
      .map((point) => point.split(" ").map(Number)) as [number[], number[]];

    expect(Math.hypot(to[0]! - from[0]!, to[1]! - from[1]!)).toBeCloseTo(
      LINE_CONNECT_TIGHT_THREAD_WIDTH,
      2,
    );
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
