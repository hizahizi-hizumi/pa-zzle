import {
  describeLineConnectStitches,
  describeLineConnectThread,
  describeLineConnectThreadPiece,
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
      "曲がるマスの角を弧で丸める",
      [0, 1, 4],
      "M0.5 0.5L1.08 0.5A0.42 0.42 0 0 1 1.5 0.92L1.5 1.5",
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
      "M0.98 0.5L1.08 0.5A0.42 0.42 0 0 1 1.5 0.92L1.5 1.02",
    ],
    ["終わりのマスを、境から中心まで", 2, "M1.5 0.98L1.5 1.5"],
  ] as const;

  test.each(cases)("%s描くこと", (_, index, expected) => {
    const piece = describeLineConnectThreadPiece(board, [0, 1, 4], index);

    expect(piece).toBe(expected);
  });
});

describe("describeLineConnectStitches", () => {
  const shape = { interval: 0.27, length: 0.6, reach: 0.2 };

  function listStitches(path: readonly number[]): { x: number; y: number }[][] {
    return describeLineConnectStitches(board, path, shape)
      .join("")
      .split("M")
      .slice(1)
      .map((stitch) =>
        stitch.split("L").map(function toPoint(pair) {
          const [x, y] = pair.split(" ").map(Number) as [number, number];
          return { x, y };
        }),
      );
  }

  test("まっすぐな線に、片側から反対側へ渡る目を等しい間隔で並べること", () => {
    const stitches = listStitches([0, 1, 2]);
    const inner = stitches.slice(2, -2).map((stitch) => stitch[0]!.x);
    const intervals = inner
      .slice(1)
      .map((x, index) => Number((x - inner[index]!).toFixed(2)));
    const crossesThread = stitches.every(
      (stitch) => stitch[0]!.y === 0.3 && stitch.at(-1)!.y === 0.7,
    );

    expect(stitches).toHaveLength(7);
    expect(Math.max(...intervals) - Math.min(...intervals)).toBeLessThan(0.02);
    expect(crossesThread).toBe(true);
  });

  test("曲がる線でも、目を通ったマスの中に収めること", () => {
    const points = listStitches([0, 1, 4]).flat();
    const outside = points.filter(
      ({ x, y }) => x < 0.3 || x > 1.71 || y < 0.29 || (x < 1 && y > 0.71),
    );

    expect(outside).toEqual([]);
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
