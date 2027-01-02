import {
  calculateMatchstickPlayScore,
  calculateMatchstickTimeDeltaMs,
  MATCHSTICK_SCORE_MAXIMUMS,
} from "@/games/matchstick/score";

/** 基準時間は 12秒 + 2×2秒 + 10×3秒 + 20×0.7秒 = 60秒。 */
const workload = {
  moveLimit: 2,
  calculationCount: 10,
  unfilteredCalculationCount: 20,
} as const;
const perfectPlay = {
  elapsedMs: 60_000,
  missedPlacementCount: 0,
  workload,
};

describe("MATCHSTICK_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(MATCHSTICK_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculateMatchstickPlayScore", () => {
  const cases = [
    ["一度も外さず、基準時間ちょうど", {}, 60, 40],
    ["2回外した", { missedPlacementCount: 2 }, 46, 40],
    ["減点が満点を超えた", { missedPlacementCount: 9 }, 0, 40],
    ["基準時間の2倍かかった", { elapsedMs: 120_000 }, 60, 20],
    ["基準時間の3倍かかった", { elapsedMs: 180_000 }, 60, 0],
  ] as const;

  test.each(cases)(
    "%sプレイを、正確さと速さに分けて採点すること",
    (_, change, accuracy, speed) => {
      const score = calculateMatchstickPlayScore({ ...perfectPlay, ...change });

      expect(score).toEqual({
        total: accuracy + speed,
        breakdown: { accuracy, speed },
      });
    },
  );

  test("基準時間の2倍かけて見抜いたプレイを、速く3回外してから当てたプレイより上にすること", () => {
    const insight = calculateMatchstickPlayScore({
      ...perfectPlay,
      elapsedMs: 120_000,
    });
    const trial = calculateMatchstickPlayScore({
      ...perfectPlay,
      elapsedMs: 30_000,
      missedPlacementCount: 3,
    });

    expect(insight.total).toBeGreaterThan(trial.total);
  });
});

describe("calculateMatchstickTimeDeltaMs", () => {
  test("動かす本数と、答えの候補になる式の数から決まる基準時間との差を返すこと", () => {
    const delta = calculateMatchstickTimeDeltaMs({
      elapsedMs: 55_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
