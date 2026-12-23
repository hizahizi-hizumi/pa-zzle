import type { LineConnectSolveWorkload } from "@/games/line-connect/problem/problem";
import {
  calculateLineConnectPlayScore,
  calculateLineConnectSpeedScoreRule,
  LINE_CONNECT_SCORE_MAXIMUMS,
} from "@/games/line-connect/score";
import { getGameResultLevel } from "@/games/result";

const workload: LineConnectSolveWorkload = {
  cellCount: 50,
  lineCount: 5,
  readingCount: 3,
  lookaheadCount: 1,
};
// 10 + 50×1 + 5×3 + 2×8 + 1×15 = 106秒
const fullScoreMs = 106_000;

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

  const players = [
    ["読んでから引く人", 1, 0, 100],
    ["1、2本を引き直しながら読む人", 1.1, 2, 87],
    ["つないでから確かめて直す人", 1.1, 5, 72],
    ["読まずに引き直して試す人", 2, 12, 35],
  ] as const;

  test.each(players)(
    "%sの点を、読みの良さの順に付けること",
    (_, pace, rerouteCount, expected) => {
      const { total } = calculateLineConnectPlayScore({
        elapsedMs: fullScoreMs * pace,
        rerouteCount,
        workload,
      });

      expect(total).toBe(expected);
    },
  );

  test("基準時間で解き、引き直しが2回までなら、評価段階が great にとどまること", () => {
    const { total } = calculateLineConnectPlayScore({
      elapsedMs: fullScoreMs,
      rerouteCount: 2,
      workload,
    });

    expect(getGameResultLevel(total)).toBe("great");
  });

  // 各レベルの問題集の、真ん中くらいの作業の量。
  const levelWorkloads = [
    ["1", { cellCount: 30, lineCount: 5, readingCount: 0, lookaheadCount: 0 }],
    ["2", { cellCount: 42, lineCount: 6, readingCount: 3, lookaheadCount: 0 }],
    ["3", { cellCount: 49, lineCount: 7, readingCount: 5, lookaheadCount: 0 }],
    ["4", { cellCount: 63, lineCount: 7, readingCount: 9, lookaheadCount: 2 }],
    ["5", { cellCount: 72, lineCount: 8, readingCount: 16, lookaheadCount: 8 }],
  ] as const;

  test.each(levelWorkloads)(
    "同じ腕前の人の点が、レベル %s の作業の量でも変わらないこと",
    (_, levelWorkload) => {
      const rule = calculateLineConnectSpeedScoreRule(levelWorkload);

      const { total } = calculateLineConnectPlayScore({
        elapsedMs: rule.fullScoreMs * 1.4,
        rerouteCount: 1,
        workload: levelWorkload,
      });

      expect(total).toBe(81);
    },
  );
});
