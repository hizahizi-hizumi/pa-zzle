import { getGameResultLevel } from "@/games/result";
import type { ShikakuSolveWorkload } from "@/games/shikaku/problem/problem";
import {
  calculateShikakuAccuracyScore,
  calculateShikakuPlayScore,
  calculateShikakuSpeedScoreRule,
  calculateShikakuTimeDeltaMs,
} from "@/games/shikaku/score";

const readingOnlyWorkload: ShikakuSolveWorkload = {
  clueCount: 10,
  basicReadingCount: 6,
  oneAheadCount: 0,
  deepLookaheadCount: 0,
};
const lookaheadWorkload: ShikakuSolveWorkload = {
  clueCount: 20,
  basicReadingCount: 20,
  oneAheadCount: 4,
  deepLookaheadCount: 2,
};

describe("calculateShikakuSpeedScoreRule", () => {
  const cases = [
    ["先読みの無い問題", readingOnlyWorkload, 80_000],
    ["先読みのある問題", lookaheadWorkload, 310_000],
  ] as const;

  test.each(cases)(
    "%s の数字と読みの量から求めた基準時間で満点、その2倍で0点にすること",
    (_, workload, fullScoreMs) => {
      const result = calculateShikakuSpeedScoreRule(workload);

      expect(result).toEqual({ fullScoreMs, zeroScoreMs: fullScoreMs * 2 });
    },
  );
});

describe("calculateShikakuTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const result = calculateShikakuTimeDeltaMs({
      elapsedMs: 60_000,
      workload: readingOnlyWorkload,
    });

    expect(result).toBe(-20_000);
  });
});

describe("calculateShikakuAccuracyScore", () => {
  test("引いた合う四角のうち盤面に残った割合で60点から下げ、多く置き違えても0点にしないこと", () => {
    const scores = [0, 1, 2, 10, 90].map((misplacedRectangleCount) =>
      calculateShikakuAccuracyScore(misplacedRectangleCount, 10),
    );

    expect(scores).toEqual([60, 55, 50, 30, 6]);
  });
});

describe("calculateShikakuPlayScore", () => {
  function scorePlay(
    workload: ShikakuSolveWorkload,
    elapsedRatio: number,
    misplacedRectangleCount: number,
  ) {
    return calculateShikakuPlayScore({
      elapsedMs:
        calculateShikakuSpeedScoreRule(workload).fullScoreMs * elapsedRatio,
      misplacedRectangleCount,
      workload,
    });
  }

  test("基準時間内に置き違えずに解いたプレイを、正確さ60点と速さ40点の満点にすること", () => {
    const result = scorePlay(readingOnlyWorkload, 1, 0);

    expect(result).toEqual({
      total: 100,
      breakdown: { accuracy: 60, speed: 40 },
    });
  });

  const levelCases = [
    ["1回読み違えた", readingOnlyWorkload, 1, 1, "great"],
    ["2回読み違えた", readingOnlyWorkload, 1, 2, "great"],
    ["置き違えずに、時間をかけた", readingOnlyWorkload, 1.4, 0, "good"],
    ["置き違えずに、とても遅い", readingOnlyWorkload, 2, 0, "clear"],
    ["速いが、何度も置き違えた", readingOnlyWorkload, 0.8, 10, "clear"],
    ["先読みの所で、少し試した", lookaheadWorkload, 1, 4, "great"],
    ["先読みの所を、試して確かめた", lookaheadWorkload, 1.1, 11, "clear"],
  ] as const;

  test.each(levelCases)(
    "%s プレイの評価段階を決めること",
    (_, workload, elapsedRatio, misplacedRectangleCount, expected) => {
      const { total } = scorePlay(
        workload,
        elapsedRatio,
        misplacedRectangleCount,
      );

      expect(getGameResultLevel(total)).toBe(expected);
    },
  );
});
