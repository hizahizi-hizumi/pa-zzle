import { parseReflectionBoard } from "@/games/reflection/puzzle/board";
import { traceReflectionLaser } from "@/games/reflection/puzzle/laser";
import {
  FRAME_WIDTH,
  getReflectionLaserPoints,
  listDistinctReflectionLaserTraces,
  listReflectionFrameBars,
  listReflectionLightHits,
  listReflectionLitSteps,
  PORT_WIDTH,
} from "@/games/reflection/ui/board/board-geometry";

describe("getReflectionLaserPoints", () => {
  const board = parseReflectionBoard(["...", "./.", "..."]);
  const entry = { side: "left", index: 1 } as const;
  const trace = traceReflectionLaser(board, entry);

  test("入った端・曲がるマスの中心・出た端を結び、両端は盤面の縁から指定した分だけ内側に置くこと", () => {
    const points = getReflectionLaserPoints(board.size, entry, trace, {
      entry: 0.05,
      exit: 0.1,
    });

    expect(
      points.map(({ x, y }) => ({
        x: Number(x.toFixed(6)),
        y: Number(y.toFixed(6)),
      })),
    ).toEqual([
      { x: 1.05, y: 2.5 },
      { x: 2.5, y: 2.5 },
      { x: 2.5, y: 1.1 },
    ]);
  });
});

describe("getReflectionLaserPoints（反射）", () => {
  test("入った位置へ戻って出る光路は、両端とも出た端の位置に置くこと", () => {
    const board = parseReflectionBoard(["...", "..o", "..."]);
    const entry = { side: "left", index: 1 } as const;
    const trace = traceReflectionLaser(board, entry);

    const points = getReflectionLaserPoints(board.size, entry, trace, {
      entry: 0.05,
      exit: 0.1,
    });

    expect(points[0]).toEqual({ x: 1.1, y: 2.5 });
    expect(points.at(-1)).toEqual({ x: 1.1, y: 2.5 });
  });
});

describe("getReflectionLaserPoints（鏡の正面）", () => {
  const board = parseReflectionBoard(["...", "..o", "..."]);
  const entry = { side: "left", index: 1 } as const;
  const trace = traceReflectionLaser(board, entry);

  test("はね返る光は、マスの中心より手前で折り返すこと", () => {
    const [, turn] = getReflectionLaserPoints(board.size, entry, trace, {
      entry: 0,
      exit: 0,
    });

    expect(turn?.y).toBe(2.5);
    expect(turn?.x).toBeGreaterThan(3);
    expect(turn?.x).toBeLessThan(3.5);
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

  test("どの辺でも、外周の数字ごとに口を1つずつ開けること", () => {
    const bars = listReflectionFrameBars(size);
    const topBars = bars.filter(
      ({ face }) => face.y < 1 && face.height === FRAME_WIDTH,
    );
    const barLength = topBars.reduce(
      (total, { face }) => total + face.width,
      0,
    );

    expect(bars).toHaveLength((size + 1) * 4);
    expect(topBars).toHaveLength(size + 1);
    expect(barLength).toBeCloseTo(size + FRAME_WIDTH * 2 - size * PORT_WIDTH);
  });
});

describe("listReflectionLitSteps", () => {
  test("戻る光が同じマスを2度目に通ったことを区別すること", () => {
    const board = parseReflectionBoard(["...", "..|", "..."]);
    const trace = traceReflectionLaser(board, { side: "left", index: 1 });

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
  test("吸い込まれる光は、進みきった時にブラックホールへ当たること", () => {
    const board = parseReflectionBoard(["...", "@..", "..."]);
    const trace = traceReflectionLaser(board, { side: "left", index: 1 });

    const hits = listReflectionLightHits(board.size, trace);

    expect(hits.map(({ progress }) => progress)).toEqual([1]);
  });
});
