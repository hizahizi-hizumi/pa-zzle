import {
  calculateRopeUntanglePlayScore,
  calculateRopeUntangleTimeDeltaMs,
  ROPE_UNTANGLE_SCORE_MAXIMUMS,
} from "@/games/rope-untangle/score";

/** 基準時間は 15秒 + 6×15秒 = 105秒。 */
const workload = { minimumMoveCount: 6 };
const perfectPlay = { elapsedMs: 105_000, moveCount: 6, workload };

describe("ROPE_UNTANGLE_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(ROPE_UNTANGLE_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculateRopeUntanglePlayScore", () => {
  const cases = [
    ["最短の手数で、基準時間ちょうどの", {}, 70, 30],
    ["最短より1手多い", { moveCount: 7 }, 65, 30],
    ["最短より12手多い", { moveCount: 18 }, 35, 30],
    ["最短より36手多い", { moveCount: 42 }, 18, 30],
    ["基準時間の2倍かかった", { elapsedMs: 210_000 }, 70, 15],
    ["基準時間の3倍かかった", { elapsedMs: 315_000 }, 70, 0],
  ] as const;

  test.each(cases)(
    "%sプレイを、効率と速さに分けて採点すること",
    (_, change, efficiency, speed) => {
      const score = calculateRopeUntanglePlayScore({
        ...perfectPlay,
        ...change,
      });

      expect(score).toEqual({
        total: efficiency + speed,
        breakdown: { efficiency, speed },
      });
    },
  );

  test("余分な手数が同じなら、最短手数によらず効率が同じ点になること", () => {
    const efficiencies = [3, 12].map(
      (minimumMoveCount) =>
        calculateRopeUntanglePlayScore({
          elapsedMs: 0,
          moveCount: minimumMoveCount + 4,
          workload: { minimumMoveCount },
        }).breakdown.efficiency,
    );

    expect(efficiencies[0]).toBe(efficiencies[1]);
  });
});

describe("calculateRopeUntangleTimeDeltaMs", () => {
  test("最短手数から決まる基準時間との差を返すこと", () => {
    const delta = calculateRopeUntangleTimeDeltaMs({
      elapsedMs: 100_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
