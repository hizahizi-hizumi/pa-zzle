import { parseReflectionBoard } from "@/games/reflection/puzzle/board";
import { traceReflectionLaser } from "@/games/reflection/puzzle/laser";
import {
  getReflectionBoardOrigin,
  getReflectionFrameWidth,
  getReflectionLaserPoints,
  listDistinctReflectionLaserTraces,
  listReflectionFrameBars,
  listReflectionLightHits,
  listReflectionLitSteps,
  PORT_WIDTH,
  type ReflectionPoint,
} from "@/games/reflection/ui/board/board-geometry";

/** 盤面の左上の角を原点とした位置。 */
function measureFromBoard({ x, y }: ReflectionPoint): ReflectionPoint {
  const origin = getReflectionBoardOrigin();
  return {
    x: Number((x - origin.x).toFixed(6)),
    y: Number((y - origin.y).toFixed(6)),
  };
}

describe("getReflectionLaserPoints", () => {
  const entry = { side: "left", index: 1 } as const;
  const insets = { entry: 0.05, exit: 0.1 };

  describe("曲がって別の位置へ出る光の場合", () => {
    const board = parseReflectionBoard(["...", "./.", "..."]);
    const trace = traceReflectionLaser(board, entry);

    test("入った端・曲がるマスの中心・出た端を結び、両端は盤面の縁から指定した分だけ内側に置くこと", () => {
      const points = getReflectionLaserPoints(board.size, entry, trace, insets);

      expect(points.map(measureFromBoard)).toEqual([
        { x: 0.05, y: 1.5 },
        { x: 1.5, y: 1.5 },
        { x: 1.5, y: 0.1 },
      ]);
    });
  });

  describe("はね返る光の場合", () => {
    const board = parseReflectionBoard(["...", "..o", "..."]);
    const trace = traceReflectionLaser(board, entry);

    test("両端を同じ口の、それぞれ指定した位置に置くこと", () => {
      const points = getReflectionLaserPoints(
        board.size,
        entry,
        trace,
        insets,
      ).map(measureFromBoard);

      expect(points[0]).toEqual({ x: 0.05, y: 1.5 });
      expect(points.at(-1)).toEqual({ x: 0.1, y: 1.5 });
    });

    test("マスの中心より手前で折り返すこと", () => {
      const [, turn] = getReflectionLaserPoints(
        board.size,
        entry,
        trace,
        insets,
      ).map(measureFromBoard);

      expect(turn?.y).toBe(1.5);
      expect(turn?.x).toBeGreaterThan(2);
      expect(turn?.x).toBeLessThan(2.5);
    });
  });
});

describe("listDistinctReflectionLaserTraces", () => {
  const board = parseReflectionBoard(["...", "./.", "..@"]);

  test("別の位置へ出る光路を両端から1本ずつに数えないこと", () => {
    const traces = listDistinctReflectionLaserTraces(board);
    const leftMiddle = traces.filter(
      ({ entry }) =>
        (entry.side === "left" && entry.index === 1) ||
        (entry.side === "top" && entry.index === 1),
    );

    expect(leftMiddle).toHaveLength(1);
    expect(traces.length).toBeLessThan(12);
  });
});

describe("listReflectionFrameBars", () => {
  const size = 5;
  const frameWidth = getReflectionFrameWidth(size);

  test("どの辺でも、外周の数字ごとに口を1つずつ開けること", () => {
    const bars = listReflectionFrameBars(size);
    const topBars = bars.filter(
      ({ y, height }) =>
        y < getReflectionBoardOrigin().y && height === frameWidth,
    );
    const barLength = topBars.reduce((total, { width }) => total + width, 0);

    expect(bars).toHaveLength((size + 1) * 4);
    expect(topBars).toHaveLength(size + 1);
    expect(barLength).toBeCloseTo(size + frameWidth * 2 - size * PORT_WIDTH);
  });
});

describe("listReflectionLitSteps", () => {
  const board = parseReflectionBoard(["...", "..|", "..."]);
  const trace = traceReflectionLaser(board, { side: "left", index: 1 });

  test("戻る光が同じマスを2度目に通ったことを区別すること", () => {
    const steps = listReflectionLitSteps(trace);

    expect(steps.map(({ passedAgain }) => passedAgain)).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
  });
});

describe("listReflectionLightHits", () => {
  const board = parseReflectionBoard(["...", "@..", "..."]);
  const trace = traceReflectionLaser(board, { side: "left", index: 1 });

  test("吸い込まれる光は、進みきった時にブラックホールへ当たること", () => {
    const hits = listReflectionLightHits(board.size, trace);

    expect(hits.map(({ progress }) => progress)).toEqual([1]);
  });
});
