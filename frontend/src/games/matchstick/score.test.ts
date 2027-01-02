import {
  calculateMatchstickPlayScore,
  calculateMatchstickTimeDeltaMs,
  MATCHSTICK_SCORE_MAXIMUMS,
} from "@/games/matchstick/score";

/** 基準時間は 10秒 + 2×3秒 + 16.8×5秒 = 100秒。 */
const workload = { moveLimit: 2, calculationCount: 16.8 } as const;
const perfectPlay = {
  elapsedMs: 100_000,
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
    ["2回外した", { missedPlacementCount: 2 }, 50, 40],
    ["減点が満点を超えた", { missedPlacementCount: 13 }, 0, 40],
    ["基準時間の2倍かかった", { elapsedMs: 200_000 }, 60, 20],
    ["基準時間の3倍かかった", { elapsedMs: 300_000 }, 60, 0],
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
});

describe("calculateMatchstickTimeDeltaMs", () => {
  test("動かす本数と、計算で確かめる式の数から決まる基準時間との差を返すこと", () => {
    const delta = calculateMatchstickTimeDeltaMs({
      elapsedMs: 95_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
