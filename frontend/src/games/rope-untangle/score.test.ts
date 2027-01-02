import {
  calculateRopeUntanglePlayScore,
  calculateRopeUntangleTimeDeltaMs,
  ROPE_UNTANGLE_SCORE_MAXIMUMS,
} from "@/games/rope-untangle/score";

/** 基準時間は 10秒 + 6×8秒 + 2×3×6秒 = 94秒。 */
const workload = {
  minimumMoveCount: 6,
  lookaheadMoveCount: 3,
  setAsideMoveCount: 2,
};
const perfectPlay = { elapsedMs: 94_000, moveCount: 6, workload };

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
    ["最短の手数で、基準時間ちょうどの", {}, 80, 20],
    ["最短より1手多い", { moveCount: 7 }, 73, 20],
    ["最短より10手多い", { moveCount: 16 }, 40, 20],
    ["最短より30手多い", { moveCount: 36 }, 20, 20],
    ["基準時間の2倍かかった", { elapsedMs: 188_000 }, 80, 10],
    ["基準時間の3倍かかった", { elapsedMs: 282_000 }, 80, 0],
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
          workload: { ...workload, minimumMoveCount },
        }).breakdown.efficiency,
    );

    expect(efficiencies[0]).toBe(efficiencies[1]);
  });
});

describe("calculateRopeUntanglePlayScore の、手数と速さの釣り合い", () => {
  test("最短の手数なら、どれだけ時間をかけても、4手余分に動かした最速のプレイより高い点になること", () => {
    const [slow, hasty] = [
      { elapsedMs: 3_600_000, moveCount: 6 },
      { elapsedMs: 0, moveCount: 10 },
    ].map((play) => calculateRopeUntanglePlayScore({ ...play, workload }));

    expect(slow!.total).toBeGreaterThan(hasty!.total);
  });
});

describe("calculateRopeUntangleTimeDeltaMs", () => {
  test("最短手数と読みの量から決まる基準時間との差を返すこと", () => {
    const delta = calculateRopeUntangleTimeDeltaMs({
      elapsedMs: 89_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
