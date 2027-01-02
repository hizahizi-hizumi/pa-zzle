import {
  calculateNumberPyramidPlayScore,
  calculateNumberPyramidTimeDeltaMs,
  NUMBER_PYRAMID_SCORE_MAXIMUMS,
} from "@/games/number-pyramid/score";

/** 基準時間は 10秒 + 30×1秒 + 3×5秒 + 1×25秒 + 10×2秒 = 100秒。 */
const workload = {
  readingCount: 1,
  triedCount: 10,
  sumCount: 3,
  enteredCellCount: 4,
  keyPressCount: 30,
};
const perfectPlay = { elapsedMs: 100_000, correctionCount: 0, workload };

describe("NUMBER_PYRAMID_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(NUMBER_PYRAMID_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculateNumberPyramidPlayScore", () => {
  const cases = [
    ["入れ直しが無く、基準時間ちょうど", {}, 70, 30],
    ["2回入れ直した", { correctionCount: 2 }, 70, 20],
    ["減点が満点を超えた", { correctionCount: 7 }, 70, 0],
    ["基準時間の2倍かかった", { elapsedMs: 200_000 }, 35, 30],
    ["基準時間の3倍かかった", { elapsedMs: 300_000 }, 0, 30],
  ] as const;

  test.each(cases)(
    "%sプレイを、速さと正確さに分けて採点すること",
    (_, change, speed, accuracy) => {
      const score = calculateNumberPyramidPlayScore({
        ...perfectPlay,
        ...change,
      });

      expect(score).toEqual({
        total: speed + accuracy,
        breakdown: { speed, accuracy },
      });
    },
  );
});

describe("calculateNumberPyramidTimeDeltaMs", () => {
  test("作業の量から決まる基準時間との差を返すこと", () => {
    const delta = calculateNumberPyramidTimeDeltaMs({
      elapsedMs: 95_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
