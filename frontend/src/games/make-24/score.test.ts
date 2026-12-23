import { calculateMake24PlayScore } from "@/games/make-24/score";

describe("calculateMake24PlayScore", () => {
  test.each([
    [60_000, 100],
    [180_000, 50],
    [300_000, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculateMake24PlayScore(elapsedMs);

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});
