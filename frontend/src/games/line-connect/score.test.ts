import type { LineConnectSolveWorkload } from "@/games/line-connect/problem/problem";
import {
  calculateLineConnectPlayScore,
  calculateLineConnectSpeedScoreRule,
  LINE_CONNECT_SCORE_MAXIMUMS,
} from "@/games/line-connect/score";

const workload: LineConnectSolveWorkload = {
  cellCount: 50,
  lineCount: 5,
  readingCount: 3,
  lookaheadCount: 1,
};
// 10 + 50×1.2 + 5×2 + 2×8 + 1×20 = 116秒
const fullScoreMs = 116_000;

describe("calculateLineConnectSpeedScoreRule", () => {
  test("盤面の把握・マス・線・先を読む所の時間を足した基準時間を返すこと", () => {
    const rule = calculateLineConnectSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs, zeroScoreMs: fullScoreMs * 3 });
  });
});

describe("calculateLineConnectPlayScore", () => {
  test("満点の合計が100点であること", () => {
    const maximums = Object.values(LINE_CONNECT_SCORE_MAXIMUMS);

    expect(maximums.reduce((total, maximum) => total + maximum, 0)).toBe(100);
  });

  const cases = [
    ["基準時間で引き直しなし", fullScoreMs, 0, { speed: 70, accuracy: 30 }],
    ["基準時間の2倍", fullScoreMs * 2, 0, { speed: 35, accuracy: 30 }],
    ["基準時間の3倍", fullScoreMs * 3, 0, { speed: 0, accuracy: 30 }],
    ["引き直し2回", fullScoreMs, 2, { speed: 70, accuracy: 20 }],
    ["減点しきった後の引き直し", fullScoreMs, 7, { speed: 70, accuracy: 0 }],
  ] as const;

  test.each(cases)(
    "%sの点を返すこと",
    (_, elapsedMs, rerouteCount, expected) => {
      const { breakdown } = calculateLineConnectPlayScore({
        elapsedMs,
        rerouteCount,
        workload,
      });

      expect(breakdown).toEqual(expected);
    },
  );
});
