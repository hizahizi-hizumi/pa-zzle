import {
  _private,
  calculateSolitairePlayScore,
  calculateSolitaireSpeedScoreRule,
  calculateSolitaireTimeDeltaMs,
  SOLITAIRE_SCORE_MAXIMUMS,
} from "@/games/solitaire/score";

const { calculateSolitaireSpeedFullScoreMs } = _private;

// 組札へ運ぶほかの手が20手の配り方。基準時間は 15 + 52 × 2 + 24 × 2 + 20 × 5 = 267秒、0点はその3倍の801秒。
const workload = { extraMoveCount: 20 };
const fullScoreMs = 267_000;

describe("calculateSolitaireSpeedFullScoreMs", () => {
  test("どの配り方も同じ操作の時間に、組札へ運ぶほかの手1手ごとに5秒を足すこと", () => {
    const fewer = calculateSolitaireSpeedFullScoreMs({ extraMoveCount: 0 });
    const more = calculateSolitaireSpeedFullScoreMs({ extraMoveCount: 30 });

    expect(fewer).toBe(167_000);
    expect(more).toBe(317_000);
  });
});

describe("calculateSolitaireSpeedScoreRule", () => {
  test("配り方の基準時間で満点、その3倍で0点になる規則を返すこと", () => {
    const rule = calculateSolitaireSpeedScoreRule(workload);

    expect(rule).toMatchObject({ fullScoreMs, zeroScoreMs: 801_000 });
  });
});

describe("calculateSolitaireTimeDeltaMs", () => {
  const cases = [
    ["基準時間より遅い", 300_000, 33_000],
    ["基準時間より速い", 200_000, -67_000],
  ] as const;

  test.each(cases)("%s時間との差を返すこと", (_, elapsedMs, expected) => {
    const delta = calculateSolitaireTimeDeltaMs({ elapsedMs, workload });

    expect(delta).toBe(expected);
  });
});

describe("calculateSolitairePlayScore", () => {
  const cases = [
    [
      "取り消さずに基準時間以内で運び切ると満点",
      { elapsedMs: fullScoreMs, retractedMoveCount: 0 },
      { stability: 60, speed: 40 },
      100,
    ],
    [
      "取り消した手1手ごとに安定性を3点引く",
      { elapsedMs: 200_000, retractedMoveCount: 5 },
      { stability: 45, speed: 40 },
      85,
    ],
    [
      "安定性は0点より下げない",
      { elapsedMs: 200_000, retractedMoveCount: 21 },
      { stability: 0, speed: 40 },
      40,
    ],
    [
      "速さは基準時間と0点の時間の間で直線に下げる",
      { elapsedMs: 2 * fullScoreMs, retractedMoveCount: 0 },
      { stability: 60, speed: 20 },
      80,
    ],
    [
      "基準時間の3倍で速さを0点にする",
      { elapsedMs: 3 * fullScoreMs, retractedMoveCount: 0 },
      { stability: 60, speed: 0 },
      60,
    ],
  ] as const;

  test.each(cases)("%sこと", (_, input, expectedBreakdown, expectedTotal) => {
    const score = calculateSolitairePlayScore({ ...input, workload });

    expect(score.breakdown).toEqual(expectedBreakdown);
    expect(score.total).toBe(expectedTotal);
  });

  test("満点の内訳が安定性60点・速さ40点の順であること", () => {
    const items = Object.entries(SOLITAIRE_SCORE_MAXIMUMS);

    expect(items).toEqual([
      ["stability", 60],
      ["speed", 40],
    ]);
  });

  describe("解き方の代表例を並べた場合", () => {
    // 基準時間に対する時間の倍率と、取り消した手の数。盤面を戻すと、それまでに打った運びがすべて取り消した手になる。
    const plays = {
      読み切る: { timeRatio: 1.5, retractedMoveCount: 0 },
      試し置きを重ねる: { timeRatio: 1.3, retractedMoveCount: 6 },
      読み違いまで待ったで戻る: { timeRatio: 1.6, retractedMoveCount: 9 },
      盤面を戻してやり直す: { timeRatio: 1.8, retractedMoveCount: 25 },
      取り消さずに遅い: { timeRatio: 2.5, retractedMoveCount: 0 },
    } as const;

    function scorePlay(name: keyof typeof plays): number {
      const { timeRatio, retractedMoveCount } = plays[name];
      return calculateSolitairePlayScore({
        elapsedMs: timeRatio * fullScoreMs,
        workload,
        retractedMoveCount,
      }).total;
    }

    test("先を読み切って取り消さずに運び切るプレイを最も高くすること", () => {
      const scores = Object.keys(plays).map((name) =>
        scorePlay(name as keyof typeof plays),
      );

      expect(Math.max(...scores)).toBe(scorePlay("読み切る"));
      expect(
        scores.filter((score) => score === scorePlay("読み切る")),
      ).toHaveLength(1);
    });

    test("取り消した手が多いほど、時間をかけても点が低いこと", () => {
      const ordered = [
        scorePlay("試し置きを重ねる"),
        scorePlay("読み違いまで待ったで戻る"),
        scorePlay("盤面を戻してやり直す"),
      ];

      expect(ordered).toEqual([...ordered].sort((left, right) => right - left));
      expect(new Set(ordered).size).toBe(ordered.length);
    });

    test("盤面を戻してやり直すプレイは、取り消さずに遅いプレイより低いこと", () => {
      const restarted = scorePlay("盤面を戻してやり直す");
      const slow = scorePlay("取り消さずに遅い");

      expect(restarted).toBeLessThan(slow);
    });
  });
});
