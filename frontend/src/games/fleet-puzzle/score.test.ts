import {
  calculateFleetPuzzlePlayScore,
  calculateFleetPuzzleSpeedScoreRule,
  FLEET_PUZZLE_SCORE_MAXIMUMS,
} from "@/games/fleet-puzzle/score";

const workload = {
  hiddenCellCount: 45,
  stallCount: 2,
  fleetReadingCount: 1,
  lookaheadCount: 0,
  deepLookaheadCount: 0,
};

test("FLEET_PUZZLE_SCORE_MAXIMUMS の合計を100点にすること", () => {
  const maximums = Object.values(FLEET_PUZZLE_SCORE_MAXIMUMS);

  expect(maximums.reduce((total, maximum) => total + maximum, 0)).toBe(100);
});

describe("calculateFleetPuzzleSpeedScoreRule", () => {
  test("見えていないマスの数から基準時間を求めること", () => {
    const rule = calculateFleetPuzzleSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 100_000, zeroScoreMs: 300_000 });
  });
});

describe("calculateFleetPuzzlePlayScore", () => {
  const cases = [
    ["基準時間ちょうど", 100_000, 100],
    ["基準時間の2倍", 200_000, 50],
    ["基準時間の3倍", 300_000, 0],
  ] as const;

  test.each(cases)("%s で解いた点を返すこと", (_, elapsedMs, expected) => {
    const score = calculateFleetPuzzlePlayScore({ elapsedMs, workload });

    expect(score.total).toBe(expected);
  });
});
