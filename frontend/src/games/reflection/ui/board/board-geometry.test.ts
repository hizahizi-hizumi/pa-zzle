import { parseReflectionBoard } from "@/games/reflection/puzzle/board";
import {
  reflectionSides,
  traceReflectionLaser,
} from "@/games/reflection/puzzle/laser";
import {
  DIGIT_HEIGHT_RATIO,
  getReflectionBoardOrigin,
  getReflectionCellPx,
  getReflectionClueLayout,
  getReflectionFrameGap,
  getReflectionLaserPoints,
  listDistinctReflectionLaserTraces,
  listReflectionFrameLines,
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

describe("listReflectionFrameLines", () => {
  const size = 5;

  test("どの辺でも、外周の数字ごとに口を1つずつ開けること", () => {
    const lines = listReflectionFrameLines(size);
    const topLines = lines.filter(
      ({ y1, y2 }) =>
        y1 === getReflectionBoardOrigin().y &&
        y2 === getReflectionBoardOrigin().y,
    );
    const lineLength = topLines.reduce(
      (total, { x1, x2 }) => total + x2 - x1,
      0,
    );

    expect(lines).toHaveLength((size + 1) * 4);
    expect(topLines).toHaveLength(size + 1);
    expect(lineLength).toBeCloseTo(size - size * PORT_WIDTH);
  });
});

describe("getReflectionClueLayout", () => {
  const sizes = [5, 6, 7, 8, 9, 10];

  /** 2桁の数字と記号の、盤面に近い側の端から、枠までの間。 */
  function measureGapToBoard(size: number, side: "top" | "left"): number {
    const { numberPx, markPx, gapPx, shiftPx } = getReflectionClueLayout(
      size,
      side,
    );
    const contentPx =
      side === "top"
        ? numberPx * DIGIT_HEIGHT_RATIO + gapPx + markPx
        : numberPx * 0.62 * 2;
    const bandPx =
      getReflectionCellPx(size) * (1 - getReflectionFrameGap(size));
    return (bandPx - contentPx) / 2 - shiftPx;
  }

  test("左右の2桁の数字を、上下と同じだけ枠から離すこと", () => {
    const gaps = sizes.map((size) => ({
      top: measureGapToBoard(size, "top"),
      left: measureGapToBoard(size, "left"),
    }));

    for (const { top, left } of gaps) {
      expect(top).toBeGreaterThan(2);
      expect(left).toBeCloseTo(top);
    }
  });

  test("数字の面を、どの辺でも同じ大きさにすること", () => {
    const layouts = sizes.map((size) =>
      reflectionSides.map((side) => {
        const { tilePx, litTilePx } = getReflectionClueLayout(size, side);
        return { tilePx, litTilePx };
      }),
    );

    for (const [first, ...others] of layouts) {
      expect(others).toEqual(others.map(() => first));
    }
  });

  test("光を入れた面に、記号と2桁の今の光のマスの数を並べて収めること", () => {
    const rooms = sizes.flatMap((size) =>
      (["top", "left"] as const).map((side) => {
        const { markPx, litTilePx } = getReflectionClueLayout(size, side);
        const countPx = (markPx / DIGIT_HEIGHT_RATIO) * 0.62 * 2;
        return litTilePx.width - markPx - countPx;
      }),
    );

    expect(Math.min(...rooms)).toBeGreaterThan(3);
  });
});

describe("listReflectionLitSteps", () => {
  const board = parseReflectionBoard(["...", "..o", "..."]);
  const trace = traceReflectionLaser(board, { side: "left", index: 1 });

  test("はね返って2回通ったマスだけを、2回通ったマスとすること", () => {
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
