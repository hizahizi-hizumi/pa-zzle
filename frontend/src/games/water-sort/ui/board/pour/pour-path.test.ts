import {
  HELD_TUBE_TILT_DEG,
  HELD_TUBE_TILT_ORIGIN,
} from "@/games/water-sort/ui/board/held-tube";
import {
  _private,
  getClampSwingScale,
  getSourcePose,
  type PourPathInput,
  planPourPath,
} from "@/games/water-sort/ui/board/pour/pour-path";
import { getPourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";
import { getLipReachingTiltDeg } from "@/games/water-sort/ui/board/pour/tilted-liquid";
import { TUBE_VIEW_WIDTH } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

const { getOverflow, getRimLip } = _private;

// iPhone の幅に7本並べた盤面の試験管の大きさ。
const tubeSize = { width: 46, height: 128 };
const bounds = { top: 80, left: 4, right: 386 };

function rectAt(left: number, top: number) {
  return { left, top, ...tubeSize };
}

function input(overrides: Partial<PourPathInput>): PourPathInput {
  return {
    source: rectAt(30, 200),
    liftY: -20,
    heldTiltDeg: -HELD_TUBE_TILT_DEG,
    destination: rectAt(140, 200),
    bounds,
    sourceSlotsBefore: 4,
    sourceSlotsAfter: 1,
    timing: getPourTiming(3),
    occupiedDirection: null,
    ...overrides,
  };
}

/** 注ぎ始めから `elapsedMs` 経ったときの、注ぎ元の口の縁の viewport の位置。 */
function getRimLipPosition(pathInput: PourPathInput, elapsedMs: number) {
  const path = planPourPath(pathInput);
  const pose = getSourcePose(path, elapsedMs);
  const unit = path.source.width / TUBE_VIEW_WIDTH;
  const rimLip = getRimLip(path.direction);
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
          getLipReachingTiltDeg(pose.amount),
          6,
        );
      }
    });
  });

  describe("注ぎ始めの姿", () => {
    const path = planPourPath(pathInput);
    // 盤面で持った試験管を傾ける中心の、箱の上の端の中央からの位置。
    const centerX = (HELD_TUBE_TILT_ORIGIN.x - 0.5) * tubeSize.width;
    const centerY = HELD_TUBE_TILT_ORIGIN.y * tubeSize.height;

    test("盤面で持った姿と同じく、持ち上げて試験管ばさみの所を中心に傾けた姿から運び始めること", () => {
      const start = getSourcePose(path, 0);
      const radian = (start.tiltDeg * Math.PI) / 180;
      const centerOnScreen = {
        x: start.x + centerX * Math.cos(radian) - centerY * Math.sin(radian),
        y: start.y + centerX * Math.sin(radian) + centerY * Math.cos(radian),
      };

      expect(start.tiltDeg).toBeCloseTo(-HELD_TUBE_TILT_DEG, 6);
      expect(start.amount).toBe(4);
      expect(centerOnScreen.x).toBeCloseTo(centerX, 6);
      expect(centerOnScreen.y).toBeCloseTo(pathInput.liftY + centerY, 6);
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

describe("getClampSwingScale", () => {
  const timing = getPourTiming(2);

  describe("盤面で持っていた柄の側が、注ぐ向きと逆の側の場合", () => {
    const path = { direction: -1 as const, timing };

    test("初めから終わりまで、柄を振らずにそのまま見せること", () => {
      const scales = [0, timing.touchMs / 4, timing.durationMs].map((ms) =>
        getClampSwingScale(path, "right", ms),
      );

      expect(scales).toEqual([1, 1, 1]);
    });
  });

  describe("盤面で持っていた柄の側が、注ぐ向きの側の場合", () => {
    const path = { direction: 1 as const, timing };

    test("持っていた側から振り始め、口に触れる前に注ぐ向きと逆の側へ振り終えること", () => {
      const start = getClampSwingScale(path, "right", 0);
      const middle = getClampSwingScale(path, "right", timing.touchMs / 4);
      const touching = getClampSwingScale(path, "right", timing.touchMs);

      expect(start).toBe(-1);
      expect(middle).toBeCloseTo(0);
      expect(touching).toBe(1);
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
    // 見出しの下端と、持ち上げと試験管ばさみの柄の分を上に取った上の段の試験管。
    const headerBounds = { top: 104, left: 4, right: 386 };
    const topRowTube = { width: 59, height: 165 };
    const cases = [
      ["隣へ1段", 242, 165, 4, 3],
      ["隣へ3段", 88, 165, 4, 1],
      ["2本先へ空になるまで2段", 88, 242, 2, 0],
      ["2本先へ空になるまで4段", 242, 88, 4, 0],
    ] as const;

    test.each(cases)(
      "持ってから戻すまで、試験管ばさみの柄も見出しにかからないこと: %s",
      (_label, sourceLeft, destinationLeft, before, after) => {
        const path = planPourPath(
          input({
            source: { left: sourceLeft, top: 158, ...topRowTube },
            destination: { left: destinationLeft, top: 158, ...topRowTube },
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
});
