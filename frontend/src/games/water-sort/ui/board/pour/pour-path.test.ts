import {
  getSourceRemainingSlots,
  type PourPathInput,
  planPourPath,
} from "@/games/water-sort/ui/board/pour/pour-path";
import { getPourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";

const viewportWidth = 390;
const tube = { width: 57, height: 203 };
const timing = getPourTiming(2);

function rectAt(left: number, top = 300) {
  return { left, top, ...tube };
}

function plan(overrides: Partial<PourPathInput> = {}) {
  return planPourPath({
    source: rectAt(100),
    destination: rectAt(240),
    viewportWidth,
    occupiedDirection: null,
    sourceSlotsBefore: 4,
    sourceSlotsAfter: 2,
    timing,
    ...overrides,
  });
}

describe("planPourPath", () => {
  test.each([
    ["右の試験管へ注ぐとき、左に立てて右へ傾けること", {}, 1],
    [
      "左の試験管へ注ぐとき、右に立てて左へ傾けること",
      { source: rectAt(240), destination: rectAt(100) },
      -1,
    ],
    [
      "画面の左寄りで真下へ注ぐとき、広い右側に立てること",
      { source: rectAt(20, 60), destination: rectAt(20) },
      -1,
    ],
    [
      "同じ側から注いでいる途中の試験管があるとき、反対側に立てること",
      { destination: rectAt(200), occupiedDirection: 1 },
      -1,
    ],
    [
      "反対側に立てると画面からはみ出すとき、同じ側に立てること",
      { destination: rectAt(330), occupiedDirection: 1 },
      1,
    ],
  ] as const)("%s", (_label, overrides, expected) => {
    const path = plan(overrides);

    expect(path.direction).toBe(expected);
  });

  test("元の所からの距離によらず、注ぎ先に対して同じ所に置くこと", () => {
    const near = plan({ source: rectAt(171) });
    const far = plan({ source: rectAt(20, 60) });

    expect(171 + near.offset.x).toBeCloseTo(20 + far.offset.x, 6);
    expect(300 + near.offset.y).toBeCloseTo(60 + far.offset.y, 6);
  });
});

describe("getSourceRemainingSlots", () => {
  test("液が移る間だけ、注ぐ前の段数から注いだ後の段数まで減らすこと", () => {
    const path = plan();

    const amounts = [
      0,
      timing.flowStartMs,
      timing.flowEndMs,
      timing.durationMs,
    ].map((elapsedMs) => getSourceRemainingSlots(path, elapsedMs));

    expect(amounts).toEqual([4, 4, 2, 2]);
  });
});
