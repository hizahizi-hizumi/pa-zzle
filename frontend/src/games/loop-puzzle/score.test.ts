import type { LoopPuzzleSolveWorkload } from "@/games/loop-puzzle/problem/problem";
import {
  calculateLoopPuzzlePlayScore,
  calculateLoopPuzzleSpeedFullScoreMs,
  calculateLoopPuzzleSpeedScoreRule,
  calculateLoopPuzzleTimeDeltaMs,
} from "@/games/loop-puzzle/score";

const readingFreeWorkload = {
  lineCount: 28,
  basicStallCount: 0,
  lookaheadStallCount: 0,
};
/** 今の問題集の、レベル1とレベル5の中央の問題に近い量。 */
const lightWorkload = {
  lineCount: 32,
  basicStallCount: 1,
  lookaheadStallCount: 0,
};
const heavyWorkload = {
  lineCount: 64,
  basicStallCount: 11,
  lookaheadStallCount: 5,
};

function scoreAt(workload: LoopPuzzleSolveWorkload, ratio: number): number {
  return calculateLoopPuzzlePlayScore({
    elapsedMs: calculateLoopPuzzleSpeedFullScoreMs(workload) * ratio,
    workload,
  }).total;
}

describe("calculateLoopPuzzleSpeedFullScoreMs", () => {
  test.each([
    // 20 + 32×1.5 + 1×6 = 74秒。
    ["読みの少ない問題", lightWorkload, 74_000],
    // 20 + 64×1.5 + 11×6 + 5×20 = 282秒。
    ["先を読む問題", heavyWorkload, 282_000],
  ])(
    "%s の基準時間を、輪の長さと読みの量から求めること",
    (_, workload, expected) => {
      const fullScoreMs = calculateLoopPuzzleSpeedFullScoreMs(workload);

      expect(fullScoreMs).toBe(expected);
    },
  );
});

describe("calculateLoopPuzzleSpeedScoreRule", () => {
  test.each([
    ["止まる所の無い問題", readingFreeWorkload, 3],
    ["読みの少ない問題", lightWorkload, 3.2],
    ["先を読む問題", heavyWorkload, 4.8],
  ])(
    "%s では、読みの割合に応じた倍率で0点になること",
    (_, workload, expected) => {
      const rule = calculateLoopPuzzleSpeedScoreRule(workload);

      expect(rule.zeroScoreMs / rule.fullScoreMs).toBeCloseTo(expected);
    },
  );
});

describe("calculateLoopPuzzleTimeDeltaMs", () => {
  test("基準時間より早く解くと負の差にすること", () => {
    const delta = calculateLoopPuzzleTimeDeltaMs({
      elapsedMs: 64_000,
      workload: lightWorkload,
    });

    expect(delta).toBe(-10_000);
  });
});

describe("calculateLoopPuzzlePlayScore", () => {
  // 時間は基準時間に対する倍率。
  test.each([
    ["答えを覚えてなぞる", 0.2, 100, 100],
    ["迷わず読む", 1, 100, 100],
    ["少し迷う", 1.3, 86, 92],
    ["ゆっくり確かめる", 2, 55, 74],
    ["長く止まる", 3, 9, 47],
    ["0点になる倍率を超える", 6, 0, 0],
  ])(
    "%s プレイの点を、かかった時間から求めること",
    (_, ratio, lightScore, heavyScore) => {
      const scores = [lightWorkload, heavyWorkload].map((workload) =>
        scoreAt(workload, ratio),
      );

      expect(scores).toEqual([lightScore, heavyScore]);
    },
  );
});
