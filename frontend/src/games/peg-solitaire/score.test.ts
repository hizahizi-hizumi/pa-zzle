import {
  calculatePegSolitairePlayScore,
  calculatePegSolitaireTimeDeltaMs,
  PEG_SOLITAIRE_SCORE_MAXIMUMS,
} from "@/games/peg-solitaire/score";

/** 基準時間は 10秒 + 9手×3秒 + 21×3秒 = 100秒。 */
const workload = { pegCount: 10, readPositionCount: 21 };
const perfectPlay = { elapsedMs: 100_000, retractedJumpCount: 0, workload };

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
    ["取り消さず、基準時間ちょうどの", {}, 60, 40],
    ["4手取り消した", { retractedJumpCount: 4 }, 48, 40],
    ["減点が満点を超えた", { retractedJumpCount: 21 }, 0, 40],
    ["基準時間の2倍かかった", { elapsedMs: 200_000 }, 60, 20],
    ["基準時間の3倍かかった", { elapsedMs: 300_000 }, 60, 0],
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

describe("calculatePegSolitaireTimeDeltaMs", () => {
  test("跳ぶ回数と見比べる並びの数から決まる基準時間との差を返すこと", () => {
    const delta = calculatePegSolitaireTimeDeltaMs({
      elapsedMs: 95_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
