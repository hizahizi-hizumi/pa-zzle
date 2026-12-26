import {
  _private,
  getSourcePose,
  POUR_HEADROOM,
  type PourPathInput,
  planPourPath,
} from "@/games/water-sort/ui/board/pour/pour-path";
import { getPourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";
import { getLipReachingTiltDeg } from "@/games/water-sort/ui/board/pour/tilted-liquid";
import {
  getTubeGeometryOf,
  STANDARD_TUBE_ASPECT_RATIO,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

const { getOverflow, getRimLip } = _private;

const tubeSize = { width: 128 * STANDARD_TUBE_ASPECT_RATIO, height: 128 };
const bounds = { top: 80, left: 4, right: 386 };

function rectAt(left: number, top: number) {
  return { left, top, ...tubeSize };
}

function input(overrides: Partial<PourPathInput>): PourPathInput {
  return {
    source: rectAt(30, 200),
    liftY: -20,
    destination: rectAt(140, 200),
    bounds,
    sourceSlotsBefore: 4,
    sourceSlotsAfter: 1,
    timing: getPourTiming(3),
    occupiedDirection: null,
    ...overrides,
  };
}

function getRimLipPosition(pathInput: PourPathInput, elapsedMs: number) {
  const path = planPourPath(pathInput);
  const pose = getSourcePose(path, elapsedMs);
  const unit = path.source.width / getTubeGeometryOf(path.source).width;
  const rimLip = getRimLip(path.source, path.direction);
  const offsetX = rimLip.x * unit - path.source.width / 2;
  const offsetY = rimLip.y * unit;
  const radian = (pose.tiltDeg * Math.PI) / 180;
  return {
    x:
      path.source.left +
      path.source.width / 2 +
      pose.x +
      offsetX * Math.cos(radian) -
      offsetY * Math.sin(radian),
    y:
      path.source.top +
      pose.y +
      offsetX * Math.sin(radian) +
      offsetY * Math.cos(radian),
    lip: path.lip,
  };
}

describe("getSourcePose", () => {
  const pathInput = input({});
  const timing = pathInput.timing;
  const pouringTimes = [0, 0.25, 0.5, 0.75, 0.99].map(
    (ratio) => timing.touchMs + (timing.flowEndMs - timing.touchMs) * ratio,
  );

  test.each(pouringTimes)(
    "注いでいる間、口の縁を注ぎ先の口に当てたままにすること: %d ms",
    (elapsedMs) => {
      const position = getRimLipPosition(pathInput, elapsedMs);

      expect(position.x).toBeCloseTo(position.lip.x, 6);
      expect(position.y).toBeCloseTo(position.lip.y, 6);
    },
  );

  test("液が出ていくほど、深く傾けること", () => {
    const path = planPourPath(pathInput);
    const tilts = pouringTimes.map(
      (elapsedMs) => getSourcePose(path, elapsedMs).tiltDeg,
    );

    for (let index = 1; index < tilts.length; index += 1) {
      expect(tilts[index]).toBeGreaterThan(tilts[index - 1] ?? 0);
    }
  });

  describe.each([
    ["4段から1段を注ぐ", 4, 3],
    ["4段から3段を注ぐ", 4, 1],
    ["2段から1段を注ぐ", 2, 1],
  ] as const)("%s場合", (_label, before, after) => {
    const keepingTiming = getPourTiming(before - after);
    const path = planPourPath(
      input({
        sourceSlotsBefore: before,
        sourceSlotsAfter: after,
        timing: keepingTiming,
      }),
    );
    const sampleTimes = Array.from(
      { length: 41 },
      (_, index) =>
        keepingTiming.touchMs +
        ((keepingTiming.flowEndMs - keepingTiming.touchMs) * index) / 40,
    );

    test("残っている液を口の縁より上に溜めず、注ぎ出している層が口に来るよう、残りがちょうど口に届く角度で傾けること", () => {
      const poses = sampleTimes.map((elapsedMs) =>
        getSourcePose(path, elapsedMs),
      );

      for (const pose of poses) {
        expect(Math.abs(pose.tiltDeg)).toBeCloseTo(
          getLipReachingTiltDeg(getTubeGeometryOf(tubeSize), pose.amount),
          6,
        );
      }
    });
  });

  describe("注ぎ始めの姿", () => {
    const path = planPourPath(pathInput);

    test("盤面で持った姿と同じく、持ち上げて立てた姿から運び始めること", () => {
      const start = getSourcePose(path, 0);

      expect(start.tiltDeg).toBeCloseTo(0, 6);
      expect(start.amount).toBe(4);
      expect(start.x).toBeCloseTo(0, 6);
      expect(start.y).toBeCloseTo(pathInput.liftY, 6);
    });

    test("注ぎ終えたら、立てて置かれていた所へ戻すこと", () => {
      const end = getSourcePose(path, timing.durationMs);

      expect(end.x).toBeCloseTo(0, 6);
      expect(end.y).toBeCloseTo(0, 6);
      expect(end.tiltDeg).toBeCloseTo(0, 6);
      expect(end.amount).toBe(1);
    });
  });
});

describe("planPourPath", () => {
  describe("注ぎ先が注ぎ元の右にある場合", () => {
    const pathInput = input({});

    test("右へ口を倒して注ぐこと", () => {
      const path = planPourPath(pathInput);

      expect(path.direction).toBe(1);
    });
  });

  describe("右端の試験管から、その左の試験管へ注ぐ場合", () => {
    const pathInput = input({
      source: rectAt(340, 200),
      destination: rectAt(286, 200),
    });

    test("右の画面の端からはみ出さないよう、左の側から注ぐこと", () => {
      const path = planPourPath(pathInput);

      expect(path.direction).toBe(1);
      expect(getOverflow(path, bounds)).toEqual({ side: 0, top: 0 });
    });
  });

  describe("左端の試験管へ注ぐ場合", () => {
    const pathInput = input({
      source: rectAt(140, 360),
      destination: rectAt(10, 200),
    });

    test("画面の端からも見出しからもはみ出さないこと", () => {
      const path = planPourPath(pathInput);

      expect(getOverflow(path, bounds)).toEqual({ side: 0, top: 0 });
    });
  });

  describe("同じ注ぎ先へ、左から注いでいる途中の試験管がある場合", () => {
    const pathInput = input({
      source: rectAt(30, 360),
      destination: rectAt(140, 200),
      occupiedDirection: 1,
    });

    test("重ならないよう、右の側から注ぐこと", () => {
      const path = planPourPath(pathInput);

      expect(path.direction).toBe(-1);
    });
  });

  describe("iPhone の幅に6本を2段に並べた盤面の、上の段どうしで注ぐ場合", () => {
    const headerBounds = { top: 80, left: 4, right: 389 };
    const topRowTube = { width: 57, height: 203 };
    const cases = [
      ["隣へ1段", 237, 168, 4, 3],
      ["隣へ3段", 99, 168, 4, 1],
      ["2本先へ空になるまで2段", 99, 237, 2, 0],
      ["2本先へ空になるまで4段", 237, 99, 4, 0],
    ] as const;

    test.each(cases)(
      "持ってから戻すまで、見出しにかからないこと: %s",
      (_label, sourceLeft, destinationLeft, before, after) => {
        const path = planPourPath(
          input({
            source: { left: sourceLeft, top: 105, ...topRowTube },
            destination: { left: destinationLeft, top: 105, ...topRowTube },
            bounds: headerBounds,
            sourceSlotsBefore: before,
            sourceSlotsAfter: after,
            timing: getPourTiming(before - after),
          }),
        );

        const overflow = getOverflow(path, headerBounds);

        expect(overflow.top).toBeLessThanOrEqual(0.5);
      },
    );
  });

  describe("上の段の左端から真ん中へ注ぐと、底が画面の端をわずかに出る盤面の場合", () => {
    const phoneBounds = { top: 80, left: 4, right: 389 };
    const tube = { top: 105, width: 57, height: 203 };

    test.each([1, 2, 4])(
      "注ぎ先を通り越して栓の閉まる所を隠さないよう、注ぎ元の側から注ぐこと: 空になるまで%d段",
      (slots) => {
        const path = planPourPath(
          input({
            source: { left: 99, ...tube },
            destination: { left: 168, ...tube },
            bounds: phoneBounds,
            sourceSlotsBefore: slots,
            sourceSlotsAfter: 0,
            timing: getPourTiming(slots),
          }),
        );

        expect(path.direction).toBe(1);
      },
    );
  });

  describe("iPad の縦の高さまで大きくした盤面の、上の段どうしで注ぐ場合", () => {
    const scale = 1.81;
    const headerBounds = { top: 80, left: 4, right: 764 };
    const topRowTube = {
      top: 100 + POUR_HEADROOM * (scale - 1),
      width: 57 * scale,
      height: 203 * scale,
    };

    test.each([
      ["隣へ3段", 207, 332, 4, 1],
      ["隣へ空になるまで4段", 332, 207, 4, 0],
      ["2本先へ空になるまで1段", 457, 207, 1, 0],
    ] as const)(
      "持ってから戻すまで、見出しにも画面の端にもかからないこと: %s",
      (_label, sourceLeft, destinationLeft, before, after) => {
        const path = planPourPath(
          input({
            source: { left: sourceLeft, ...topRowTube },
            destination: { left: destinationLeft, ...topRowTube },
            bounds: headerBounds,
            sourceSlotsBefore: before,
            sourceSlotsAfter: after,
            timing: getPourTiming(before - after),
          }),
        );

        const overflow = getOverflow(path, headerBounds);

        expect(overflow.top).toBeLessThanOrEqual(0.5);
        expect(overflow.side).toBeLessThanOrEqual(0.5);
      },
    );
  });

  describe("iPhone の幅の盤面で、真ん中の試験管へ空になるまで注ぐ場合", () => {
    const phoneBounds = { top: 80, left: 4, right: 389 };
    const tube = { top: 105, width: 57, height: 203 };

    test("底が画面の端からはみ出さず、流れが口の中に落ちるよう、口の縁を奥へずらすこと", () => {
      const path = planPourPath(
        input({
          source: { left: 99, ...tube },
          destination: { left: 168, ...tube },
          bounds: phoneBounds,
          sourceSlotsAfter: 0,
          timing: getPourTiming(4),
        }),
      );
      const overflow = getOverflow(path, phoneBounds);

      expect(overflow.side).toBeLessThanOrEqual(0.5);
      expect(path.lip.x).toBeGreaterThan(168 + 57 / 2);
      expect(path.lip.x).toBeLessThan(168 + (57 * 3) / 4);
    });
  });
});
