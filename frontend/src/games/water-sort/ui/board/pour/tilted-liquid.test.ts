import {
  _private,
  getTiltedLiquid,
  getTiltedLiquidRuns,
  getTiltedMarkCenters,
} from "@/games/water-sort/ui/board/pour/tilted-liquid";
import {
  getSlotCenter,
  getSurfaceY,
  getTubeGeometry,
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

describe("getTiltedMarkCenters", () => {
  test("立てた試験管では、止まっている試験管の印と同じ所に置くこと", () => {
    const centers = getTiltedMarkCenters(geometry, 4, 0);

    centers.forEach(([x, y], slot) => {
      const [settledX, settledY] = getSlotCenter(geometry, slot);
      expect(x).toBeCloseTo(settledX, 0);
      expect(y).toBeCloseTo(settledY, 0);
    });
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
