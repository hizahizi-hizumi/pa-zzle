import { getGameResultLevel } from "@/games/result";
import type { ShikakuSolveWorkload } from "@/games/shikaku/problem/problem";
import {
  calculateShikakuPlayScore,
  calculateShikakuSpeedScoreRule,
  calculateShikakuTimeDeltaMs,
} from "@/games/shikaku/score";

const workload: ShikakuSolveWorkload = {
  cellCount: 49,
  clueCount: 10,
  oneAheadCount: 0,
  deepLookaheadCount: 0,
  heldReadingCount: 0,
};
const widerWorkload: ShikakuSolveWorkload = {
  cellCount: 100,
  clueCount: 15,
  oneAheadCount: 0,
  deepLookaheadCount: 0,
  heldReadingCount: 0,
};
const fullScoreMs = 99_000;

describe("calculateShikakuSpeedScoreRule", () => {
  test("盤面把握10秒にマスと数字の時間を足した基準時間で満点、その2倍で0点にすること", () => {
    const result = calculateShikakuSpeedScoreRule(workload);

    expect(result).toEqual({ fullScoreMs, zeroScoreMs: fullScoreMs * 2 });
  });
});

describe("calculateShikakuTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const result = calculateShikakuTimeDeltaMs({ elapsedMs: 60_000, workload });

    expect(result).toBe(-39_000);
  });
});

describe("calculateShikakuPlayScore", () => {
  function scorePlay(
    elapsedRatio: number,
    misplacedRectangleCount: number,
    playWorkload = workload,
  ) {
    return calculateShikakuPlayScore({
      elapsedMs:
        calculateShikakuSpeedScoreRule(playWorkload).fullScoreMs * elapsedRatio,
      misplacedRectangleCount,
      workload: playWorkload,
    });
  }

  test("基準時間内に置き違えずに解いたプレイを、速さ70点と正確さ30点の満点にすること", () => {
    const result = scorePlay(1, 0);

    expect(result).toEqual({
      total: 100,
      breakdown: { speed: 70, accuracy: 30 },
    });
  });

  test("置き違い1回につき3点を減らし、0点より下げないこと", () => {
    const accuracies = [1, 11].map(
      (misplacedRectangleCount) =>
        scorePlay(1, misplacedRectangleCount).breakdown.accuracy,
    );

    expect(accuracies).toEqual([27, 0]);
  });

  test("基準時間に対して同じ割合で解けば、作業の量が違っても同じ点にすること", () => {
    const narrow = scorePlay(1.5, 1);
    const wide = scorePlay(1.5, 1, widerWorkload);

    expect(wide).toEqual(narrow);
  });

  const levelCases = [
    ["速く、2回だけ置き違えた", 0.9, 2, "great"],
    ["置き違えずに、とても遅い", 2, 0, "clear"],
    ["速いが、何度も置き違えた", 0.9, 8, "clear"],
  ] as const;

  test.each(levelCases)(
    "%s プレイの評価段階を決めること",
    (_, elapsedRatio, misplacedRectangleCount, expected) => {
      const { total } = scorePlay(elapsedRatio, misplacedRectangleCount);

      expect(getGameResultLevel(total)).toBe(expected);
    },
  );
});
