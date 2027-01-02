import {
  calculatePegSolitairePlayScore,
  calculatePegSolitaireSpeedScoreRule,
  calculatePegSolitaireTimeDeltaMs,
  PEG_SOLITAIRE_SCORE_MAXIMUMS,
} from "@/games/peg-solitaire/score";
import { getGameResultLevel } from "@/games/result";

/** 基準時間は 20秒 + 9手×5秒 + 15×3秒 = 110秒。 */
const workload = { pegCount: 10, readPositionCount: 15 };
const perfectPlay = { elapsedMs: 110_000, retractedJumpCount: 0, workload };

describe("PEG_SOLITAIRE_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(PEG_SOLITAIRE_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculatePegSolitairePlayScore", () => {
  const cases = [
    ["取り消さず、基準時間ちょうどの", {}, 70, 30],
    ["4手取り消した", { retractedJumpCount: 4 }, 60, 30],
    ["奇数の手を取り消した", { retractedJumpCount: 1 }, 68, 30],
    ["減点が満点を超えた", { retractedJumpCount: 29 }, 0, 30],
    ["基準時間の2倍かかった", { elapsedMs: 220_000 }, 70, 15],
    ["基準時間の3倍かかった", { elapsedMs: 330_000 }, 70, 0],
  ] as const;

  test.each(cases)(
    "%sプレイを、安定性と速さに分けて採点すること",
    (_, change, stability, speed) => {
      const score = calculatePegSolitairePlayScore({
        ...perfectPlay,
        ...change,
      });

      expect(score).toEqual({
        total: stability + speed,
        breakdown: { stability, speed },
      });
    },
  );
});

describe("解き方どうしの比べ方", () => {
  function calculateTotal(change: Partial<typeof perfectPlay>): number {
    return calculatePegSolitairePlayScore({ ...perfectPlay, ...change }).total;
  }
  const comparisons = [
    [
      "3倍の時間をかけて読み切ったプレイを、速く跳んでは13手戻したプレイより",
      { elapsedMs: 330_000 },
      { elapsedMs: 30_000, retractedJumpCount: 13 },
    ],
    [
      "早く気づいて2手戻したプレイを、行き詰まるまで進んで8手戻したプレイより",
      { retractedJumpCount: 2 },
      { retractedJumpCount: 8 },
    ],
  ] as const;

  test.each(comparisons)("%s高くすること", (_, better, worse) => {
    const betterTotal = calculateTotal(better);
    const worseTotal = calculateTotal(worse);

    expect(betterTotal).toBeGreaterThan(worseTotal);
  });

  test("速く解いていれば、1回の読み違いで8手戻しても、good に残すこと", () => {
    const level = getGameResultLevel(calculateTotal({ retractedJumpCount: 8 }));

    expect(level).toBe("good");
  });
});

describe("calculatePegSolitaireSpeedScoreRule", () => {
  const cases = [
    ["上限ちょうど", 80, 320_000],
    ["上限を超える", 200, 380_000],
  ] as const;

  test.each(cases)(
    "考える並びが%sとき、上限を超えた分だけを軽く足した基準時間にすること",
    (_, readPositionCount, fullScoreMs) => {
      const rule = calculatePegSolitaireSpeedScoreRule({
        pegCount: 13,
        readPositionCount,
      });

      expect(rule).toEqual({ fullScoreMs, zeroScoreMs: fullScoreMs * 3 });
    },
  );
});

describe("calculatePegSolitaireTimeDeltaMs", () => {
  test("跳ぶ回数と見比べる並びの数から決まる基準時間との差を返すこと", () => {
    const delta = calculatePegSolitaireTimeDeltaMs({
      elapsedMs: 105_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
