import {
  _private,
  getLipReachingTiltDeg,
  getTiltedLiquid,
  getTiltedLiquidRuns,
  getTiltedMarks,
} from "@/games/water-sort/ui/board/pour/tilted-liquid";
import {
  getSlotCenter,
  getSurfaceY,
  getTubeGeometry,
  TUBE_MOUTH_Y,
  type TubePoint,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

const { getVolume, areaOf } = _private;
const geometry = getTubeGeometry();

/** 傾けた試験管を画面で見たときの、下向きの深さ。 */
function listDepths(points: readonly TubePoint[], tiltDeg: number): number[] {
  const radian = (tiltDeg * Math.PI) / 180;
  return points.map(([x, y]) => x * Math.sin(radian) + y * Math.cos(radian));
}

describe("getTiltedLiquidRuns", () => {
  const contents = [0, 0, 3, 0];

  test("同じ試薬が続く段をひとつの層にまとめること", () => {
    const runs = getTiltedLiquidRuns(contents);

    expect(runs).toEqual([
      { colorIndex: 0, fromSlot: 0, toSlot: 2 },
      { colorIndex: 3, fromSlot: 2, toSlot: 3 },
      { colorIndex: 0, fromSlot: 3, toSlot: 4 },
    ]);
  });
});

describe("getTiltedMarks", () => {
  test("立てた試験管では、止まっている試験管の印と同じ所に同じ大きさで置くこと", () => {
    const marks = getTiltedMarks(geometry, 4, 4, 0);

    marks.forEach((mark, slot) => {
      const [x, y] = getSlotCenter(geometry, slot);
      expect(mark?.scale).toBe(1);
      expect(mark?.center[0]).toBeCloseTo(x, 0);
      expect(mark?.center[1]).toBeCloseTo(y, 0);
    });
  });

  test.each([30, 60, 75, -60])(
    "%i度傾けても、残っている段の印を読める大きさで残すこと",
    (tiltDeg) => {
      const marks = getTiltedMarks(geometry, 4, 3, tiltDeg);

      expect(marks[3]).toBeNull();
      for (const mark of marks.slice(0, 3)) {
        expect(mark?.scale).toBeGreaterThanOrEqual(0.7);
      }
    },
  );

  test("注がれて減っていく段の印を、消えるまで少しずつ小さくすること", () => {
    const scales = [1, 0.4, 0.2].map(
      (amount) => getTiltedMarks(geometry, 1, amount, 0)[0]?.scale ?? 0,
    );

    expect(scales).toEqual([1, 0.8, 0.4]);
  });
});

describe("getTiltedLiquid", () => {
  const runs = getTiltedLiquidRuns([1, 2, 2, 5]);

  describe("立てた試験管の場合", () => {
    test("液面を、立てた試験管の液面と同じ高さにすること", () => {
      const liquid = getTiltedLiquid(geometry, runs, 4, 0);

      expect(Math.min(...listDepths(liquid[2]?.points ?? [], 0))).toBeCloseTo(
        getSurfaceY(geometry, 4),
      );
    });
  });

  const tilts = [30, 60, 85, -60] as const;

  describe.each(tilts)("%i度傾けた場合", (tiltDeg) => {
    test("層の境目を水平に保ち、上の層の底と下の層の液面を同じ深さにすること", () => {
      const depths = getTiltedLiquid(geometry, runs, 4, tiltDeg).map((layer) =>
        listDepths(layer.points, tiltDeg),
      );

      expect(depths).toHaveLength(3);
      depths.slice(1).forEach((upper, index) => {
        expect(Math.max(...upper)).toBeCloseTo(
          Math.min(...(depths[index] ?? [])),
          6,
        );
      });
    });

    test("傾けても、層ごとの液の量を変えないこと", () => {
      const liquid = getTiltedLiquid(geometry, runs, 3.5, tiltDeg);
      const areas = liquid.map((layer) => areaOf(layer.points));

      expect(areas[0]).toBeCloseTo(getVolume(geometry, 1), 1);
      expect(areas[1]).toBeCloseTo(
        getVolume(geometry, 3) - getVolume(geometry, 1),
        1,
      );
      expect(areas[2]).toBeCloseTo(
        getVolume(geometry, 3.5) - getVolume(geometry, 3),
        1,
      );
    });
  });

  describe.each([1, 2, 3])("%i段を残して注いでいる場合", (slots) => {
    const pouringRuns = getTiltedLiquidRuns([1, 2, 3, 4].slice(0, slots));
    const tiltDeg = getLipReachingTiltDeg(geometry, slots) + 4;

    test("傾けた液の量の合計を、残っている段の数の液の量にすること", () => {
      const liquid = getTiltedLiquid(geometry, pouringRuns, slots, tiltDeg);
      const total = liquid.reduce(
        (sum, layer) => sum + areaOf(layer.points),
        0,
      );

      expect(total).toBeCloseTo(getVolume(geometry, slots), 1);
    });

    test("段ごとの色を、下から順に1段ずつの量で残すこと", () => {
      const liquid = getTiltedLiquid(geometry, pouringRuns, slots, tiltDeg);

      expect(liquid.map((layer) => layer.colorIndex)).toEqual(
        [1, 2, 3].slice(0, slots),
      );
      liquid.forEach((layer, index) => {
        expect(areaOf(layer.points)).toBeCloseTo(
          getVolume(geometry, index + 1) - getVolume(geometry, index),
          1,
        );
      });
    });
  });

  describe("液面の層の残りが、口から流れ出ている液の厚みより薄い場合", () => {
    const tiltDeg = getLipReachingTiltDeg(geometry, 3.02);
    const outflowDepth = 1.5;

    test("液面から流れ出ている液の厚みまでを液面の層で描き、その下の層をそこから始めること", () => {
      const liquid = getTiltedLiquid(
        geometry,
        runs,
        3.02,
        tiltDeg,
        outflowDepth,
      );
      const surfaceDepth = Math.min(
        ...listDepths(liquid[2]?.points ?? [], tiltDeg),
      );
      const belowDepths = listDepths(liquid[1]?.points ?? [], tiltDeg);

      expect(liquid[2]?.colorIndex).toBe(5);
      expect(liquid[2]?.points.length).toBeGreaterThan(0);
      expect(Math.min(...belowDepths)).toBeCloseTo(
        surfaceDepth + outflowDepth,
        6,
      );
    });
  });

  describe("下の層を上の層の裏へ重ねる場合", () => {
    const tiltDeg = 60;
    const layerOverlap = 1;

    test.each([
      ["重ねる深さより厚い上の層には、その深さまで重ねること", 3.5, 1],
      ["重ねる深さより薄い上の層には、液面まで重ねること", 3.01, null],
    ] as const)("%s", (_, amount, expectedOverlap) => {
      const depths = getTiltedLiquid(
        geometry,
        runs,
        amount,
        tiltDeg,
        0,
        layerOverlap,
      ).map((layer) => listDepths(layer.points, tiltDeg));
      const below = Math.min(...(depths[1] ?? []));
      const surface = Math.min(...(depths[2] ?? []));
      const boundary = Math.max(...(depths[2] ?? []));

      expect(below).toBeCloseTo(
        expectedOverlap === null ? surface : boundary - expectedOverlap,
        6,
      );
    });
  });

  describe("注ぎ出して上の層が無くなった場合", () => {
    test("無くなった層は形を持たず、残りの層の上を液面にすること", () => {
      const liquid = getTiltedLiquid(geometry, runs, 3, 70);

      expect(liquid.map((layer) => layer.points.length > 0)).toEqual([
        true,
        true,
        false,
      ]);
    });
  });
});

describe("getVolume", () => {
  const secondSlotVolume = getVolume(geometry, 2) - getVolume(geometry, 1);

  test.each([1, 3, 4])(
    "底の丸いいちばん下の段も含めて、どの段も同じ量にすること: 下から%d段目",
    (slots) => {
      const volume =
        getVolume(geometry, slots) - getVolume(geometry, slots - 1);

      // 底の丸みは折れ線で囲むので、0.5% までの差を許す。
      expect(volume / secondSlotVolume).toBeCloseTo(1, 2);
    },
  );
});

describe("getLipReachingTiltDeg", () => {
  const amounts = [4, 3, 2, 1, 0.25] as const;

  test("満ちているほど浅く、残りが少ないほど深く傾けること", () => {
    const tilts = amounts.map((amount) =>
      getLipReachingTiltDeg(geometry, amount),
    );

    for (let index = 1; index < tilts.length; index += 1) {
      expect(tilts[index]).toBeGreaterThan(tilts[index - 1] ?? 0);
    }
  });

  test("液が無ければ、試験管を水平にすること", () => {
    const tilt = getLipReachingTiltDeg(geometry, 0);

    expect(tilt).toBeCloseTo(90);
  });

  describe("残りの液がちょうど口に届く角度の場合", () => {
    const tiltDeg = getLipReachingTiltDeg(geometry, 2.5);
    const sameReagentRuns = getTiltedLiquidRuns([0, 0, 0]);

    test("液面が口の縁を通ること", () => {
      const liquid = getTiltedLiquid(geometry, sameReagentRuns, 2.5, tiltDeg);
      const lipDepth = Math.min(
        ...listDepths([[geometry.inner.right, TUBE_MOUTH_Y]], tiltDeg),
      );

      expect(
        Math.min(...listDepths(liquid[0]?.points ?? [], tiltDeg)),
      ).toBeCloseTo(lipDepth, 1);
    });
  });
});
