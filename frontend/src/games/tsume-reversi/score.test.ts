import {
  calculateTsumeReversiPlayScore,
  calculateTsumeReversiTimeDeltaMs,
  TSUME_REVERSI_SCORE_MAXIMUMS,
} from "@/games/tsume-reversi/score";

/** 基準時間は 10秒 + 5×12秒 = 70秒。 */
const workload = { blackTurnCount: 5 };
const perfectPlay = { elapsedMs: 70_000, wrongMoveCount: 0, workload };

describe("TSUME_REVERSI_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(TSUME_REVERSI_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculateTsumeReversiPlayScore", () => {
  const cases = [
    ["はずれの手を打たず、基準時間ちょうど", {}, 60, 40],
    ["はずれの手を1回打った", { wrongMoveCount: 1 }, 45, 40],
    ["減点が満点を超えた", { wrongMoveCount: 5 }, 0, 40],
    ["基準時間の2倍かかった", { elapsedMs: 140_000 }, 60, 20],
    ["基準時間の3倍かかった", { elapsedMs: 210_000 }, 60, 0],
  ] as const;

  test.each(cases)(
    "%sプレイを、正確さと速さに分けて採点すること",
    (_, change, accuracy, speed) => {
      const score = calculateTsumeReversiPlayScore({
        ...perfectPlay,
        ...change,
      });

      expect(score).toEqual({
        total: accuracy + speed,
        breakdown: { accuracy, speed },
      });
    },
  );
});

describe("calculateTsumeReversiTimeDeltaMs", () => {
  test("問題の黒の手数から決まる基準時間との差を返すこと", () => {
    const delta = calculateTsumeReversiTimeDeltaMs({
      elapsedMs: 65_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
