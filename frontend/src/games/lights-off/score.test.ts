import {
  calculateLightsOffPlayScore,
  calculateLightsOffTimeDeltaMs,
  getLightsOffScoredWorkload,
  LIGHTS_OFF_SCORE_MAXIMUMS,
} from "@/games/lights-off/score";

/** 基準時間は 10秒 + 6×2秒 + 13×6秒 = 100秒。 */
const workload = { minimumPressCount: 6, imaginedPressCount: 13 };
const perfectPlay = {
  elapsedMs: 100_000,
  markedCellCount: 6,
  removedMarkCount: 0,
  workload,
};

describe("LIGHTS_OFF_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(LIGHTS_OFF_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculateLightsOffPlayScore", () => {
  const cases = [
    ["印を消さず、余分も無く、基準時間ちょうど", {}, 60, 40],
    ["後から印を2つ消した", { removedMarkCount: 2 }, 50, 40],
    ["余分な印が3つ残った", { markedCellCount: 9 }, 45, 40],
    ["減点が満点を超えた", { removedMarkCount: 13 }, 0, 40],
    ["基準時間の2倍かかった", { elapsedMs: 200_000 }, 60, 20],
    ["基準時間の3倍かかった", { elapsedMs: 300_000 }, 60, 0],
  ] as const;

  test.each(cases)(
    "%sプレイを、正確さと速さに分けて採点すること",
    (_, change, accuracy, speed) => {
      const score = calculateLightsOffPlayScore({ ...perfectPlay, ...change });

      expect(score).toEqual({
        total: accuracy + speed,
        breakdown: { accuracy, speed },
      });
    },
  );
});

describe("calculateLightsOffTimeDeltaMs", () => {
  test("最少の数と、確かめるマスの数から決まる基準時間との差を返すこと", () => {
    const delta = calculateLightsOffTimeDeltaMs({
      elapsedMs: 95_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});

describe("getLightsOffScoredWorkload", () => {
  test("読み切るまでの重さの合計を、確かめるマスの数とすること", () => {
    const scored = getLightsOffScoredWorkload(6, { totalCost: 13 });

    expect(scored).toEqual(workload);
  });
});
