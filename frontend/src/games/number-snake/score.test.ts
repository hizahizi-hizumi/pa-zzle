import {
  calculateNumberSnakePlayScore,
  calculateNumberSnakeSpeedScoreRule,
  calculateNumberSnakeTimeDeltaMs,
  NUMBER_SNAKE_SCORE_MAXIMUMS,
} from "@/games/number-snake/score";

const workload = {
  hiddenNumberCount: 20,
  cellReadingCount: 2,
  immediateContradictionCount: 1,
  lookaheadCount: 2,
  heldNumberCount: 5,
};

describe("calculateNumberSnakeSpeedScoreRule", () => {
  test("置く数字の数と読みの量から、問題ごとの基準時間を決めること", () => {
    const rule = calculateNumberSnakeSpeedScoreRule(workload);

    // 10 + 20×3 + 2×5 + 1×10 + 2×10 + 5×6 = 140秒。
    expect(rule).toEqual({ fullScoreMs: 140_000, zeroScoreMs: 280_000 });
  });
});

describe("calculateNumberSnakeTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateNumberSnakeTimeDeltaMs({
      elapsedMs: 120_000,
      workload,
    });

    expect(delta).toBe(-20_000);
  });
});

describe("calculateNumberSnakePlayScore", () => {
  const cases = [
    ["基準時間ちょうどで置き直しの無い", 140_000, 0, 70, 30],
    ["基準時間の1.5倍で2回置き直した", 210_000, 2, 35, 24],
    ["基準時間の2倍で10回より多く置き直した", 280_000, 12, 0, 0],
  ] as const;

  test.each(cases)(
    "%sプレイを採点すること",
    (_, elapsedMs, correctionCount, speed, accuracy) => {
      const score = calculateNumberSnakePlayScore({
        elapsedMs,
        correctionCount,
        workload,
      });

      expect(score).toEqual({
        total: speed + accuracy,
        breakdown: { speed, accuracy },
      });
    },
  );

  const lightWorkload = {
    hiddenNumberCount: 12,
    cellReadingCount: 0,
    immediateContradictionCount: 0,
    lookaheadCount: 0,
    heldNumberCount: 0,
  };
  const heavyWorkload = {
    hiddenNumberCount: 42,
    cellReadingCount: 5,
    immediateContradictionCount: 3,
    lookaheadCount: 4,
    heldNumberCount: 13,
  };

  function scorePlay(
    playWorkload: typeof lightWorkload,
    fullScoreTimeRatio: number,
    correctionCount: number,
  ): number {
    const { fullScoreMs } = calculateNumberSnakeSpeedScoreRule(playWorkload);
    return calculateNumberSnakePlayScore({
      elapsedMs: fullScoreMs * fullScoreTimeRatio,
      correctionCount,
      workload: playWorkload,
    }).total;
  }

  describe("先を読む所の多い 8×8 の問題を、同じ読む速さで解いた代表的なプレイ例", () => {
    // 止まるたびに試したプレイの値は、レベル5の問題集で解き方の模型を動かした中央値（Hidato成績評価.md §6）。
    const plays = [
      ["読んで決めてから置いた", 1, 0, 100],
      ["読んで置き、後から2回気づいて直した", 1, 2, 94],
      ["止まるたびに試した", 1.4, 15, 42],
      ["1から当てずっぽうに進めた", 2.5, 40, 0],
    ] as const;

    test.each(plays)(
      "%sプレイを、基準時間の%f倍・置き直し%i回で%i点にすること",
      (_, fullScoreTimeRatio, correctionCount, expected) => {
        const total = scorePlay(
          heavyWorkload,
          fullScoreTimeRatio,
          correctionCount,
        );

        expect(total).toBe(expected);
      },
    );
  });

  test("読む速さと置き直しが同じなら、易しい問題と難しい問題を同じ点にすること", () => {
    const totals = [lightWorkload, heavyWorkload].map((playWorkload) =>
      scorePlay(playWorkload, 1.2, 1),
    );

    expect(totals).toEqual([83, 83]);
  });

  test("満点の合計を100点にすること", () => {
    const total = Object.values(NUMBER_SNAKE_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});
