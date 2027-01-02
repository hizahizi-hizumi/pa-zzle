import {
  getPouredRatio,
  getPourTiming,
} from "@/games/water-sort/ui/board/pour/pour-timing";

describe("getPourTiming", () => {
  const slotCounts = [1, 2, 3, 4] as const;

  test("注ぐ段が多いほど、注ぐ動きを長くすること", () => {
    const durations = slotCounts.map(
      (slotCount) => getPourTiming(slotCount).durationMs,
    );

    expect(durations).toEqual([...durations].sort((a, b) => a - b));
    expect(new Set(durations).size).toBe(slotCounts.length);
  });

  const expectedDurations = [
    [1, 710],
    [3, 1010],
  ] as const;

  test.each(expectedDurations)(
    "%i段を注ぐ動きを %i ms にすること",
    (slotCount, expected) => {
      const timing = getPourTiming(slotCount);

      expect(timing.durationMs).toBe(expected);
    },
  );
});

describe("getPouredRatio", () => {
  const timing = getPourTiming(2);

  test("液が移り始めてから、移り終わるまでに、注ぎ先の液を減らさずに増やしきること", () => {
    const ratios = Array.from({ length: 21 }, (_, index) =>
      getPouredRatio(
        timing,
        timing.flowStartMs +
          ((timing.flowEndMs - timing.flowStartMs) * index) / 20,
      ),
    );

    expect(ratios[0]).toBe(0);
    expect(ratios.at(-1)).toBe(1);
    expect(ratios).toEqual([...ratios].sort((a, b) => a - b));
  });

  test("液が移り始める前は、注ぎ先の液を増やさないこと", () => {
    const landed = getPouredRatio(timing, timing.flowStartMs - 1);

    expect(landed).toBe(0);
  });
});
