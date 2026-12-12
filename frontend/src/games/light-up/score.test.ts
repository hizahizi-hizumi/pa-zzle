import type { LightUpSolveWorkload } from "@/games/light-up/problem/problem";
import {
  calculateLightUpPlayScore,
  calculateLightUpSpeedFullScoreMs,
  calculateLightUpTimeDeltaMs,
} from "@/games/light-up/score";

// L1 の 6×6 と L5 の 10×10 の固定問題の白いマス。
const smallWorkload: LightUpSolveWorkload = { whiteCellCount: 28 };
const largeWorkload: LightUpSolveWorkload = { whiteCellCount: 67 };

describe("calculateLightUpSpeedFullScoreMs", () => {
  const cases = [
    ["白いマスの少ない問題", smallWorkload, 94_000],
    ["白いマスの多い問題", largeWorkload, 211_000],
  ] as const;

  test.each(cases)(
    "%s で、盤面把握10秒に白いマス1つ3秒を足すこと",
    (_, workload, expected) => {
      const result = calculateLightUpSpeedFullScoreMs(workload);

      expect(result).toBe(expected);
    },
  );
});

describe("calculateLightUpTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const result = calculateLightUpTimeDeltaMs({
      elapsedMs: 60_000,
      workload: smallWorkload,
    });

    expect(result).toBe(-34_000);
  });
});

describe("calculateLightUpPlayScore", () => {
  const cases = [
    [
      "基準時間内に外さずに解いた",
      { elapsedMs: 94_000, removedBulbCount: 0, restartCount: 0, undoCount: 0 },
      { total: 100, breakdown: { accuracy: 60, speed: 40 } },
    ],
    [
      "電球を2個外し、待ったを1回使った",
      { elapsedMs: 94_000, removedBulbCount: 2, restartCount: 0, undoCount: 1 },
      { total: 88, breakdown: { accuracy: 48, speed: 40 } },
    ],
    [
      "盤面を戻し、基準時間の1.5倍かかった",
      {
        elapsedMs: 141_000,
        removedBulbCount: 0,
        restartCount: 1,
        undoCount: 0,
      },
      { total: 65, breakdown: { accuracy: 45, speed: 20 } },
    ],
    [
      "減点が満点を超え、基準時間の2倍以上かかった",
      {
        elapsedMs: 200_000,
        removedBulbCount: 13,
        restartCount: 0,
        undoCount: 0,
      },
      { total: 0, breakdown: { accuracy: 0, speed: 0 } },
    ],
  ] as const;

  test.each(cases)("%s プレイの点を返すこと", (_, play, expected) => {
    const result = calculateLightUpPlayScore({
      ...play,
      workload: smallWorkload,
    });

    expect(result).toEqual(expected);
  });
});
