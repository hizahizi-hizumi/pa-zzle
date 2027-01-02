import { getGameResultLevel } from "@/games/result";
import {
  calculateTsumeReversiPlayScore,
  calculateTsumeReversiSpeedScoreRule,
  calculateTsumeReversiTimeDeltaMs,
  TSUME_REVERSI_SCORE_MAXIMUMS,
} from "@/games/tsume-reversi/score";

/** 基準時間は 10 + 5×3 + 1×2 + √25×12 = 87秒。 */
const workload = { blackTurnCount: 5, whiteReplyCount: 1, readMoveCount: 25 };
const perfectPlay = { elapsedMs: 87_000, wrongMoveCount: 0, workload };

describe("TSUME_REVERSI_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(TSUME_REVERSI_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculateTsumeReversiSpeedScoreRule", () => {
  const workCases = [
    ["黒の手", { blackTurnCount: 6 }, 90_000],
    ["白の打ち返し", { whiteReplyCount: 2 }, 89_000],
    ["頭の中で打ってみる手", { readMoveCount: 100 }, 147_000],
  ] as const;

  test.each(workCases)(
    "%sが多い問題ほど、基準時間を長くすること",
    (_, change, expected) => {
      const { fullScoreMs } = calculateTsumeReversiSpeedScoreRule({
        ...workload,
        ...change,
      });

      expect(fullScoreMs).toBe(expected);
    },
  );

  test("基準時間を、秒の単位に丸めること", () => {
    const { fullScoreMs } = calculateTsumeReversiSpeedScoreRule({
      ...workload,
      readMoveCount: 26,
    });

    expect(fullScoreMs).toBe(88_000);
  });
});

describe("calculateTsumeReversiPlayScore", () => {
  const cases = [
    ["はずれの手を打たず、基準時間ちょうど", {}, 80, 20],
    ["はずれの手を1回打った", { wrongMoveCount: 1 }, 55, 20],
    ["減点が満点を超えた", { wrongMoveCount: 4 }, 0, 20],
    ["基準時間の2倍かかった", { elapsedMs: 174_000 }, 80, 10],
    ["基準時間の3倍かかった", { elapsedMs: 261_000 }, 80, 0],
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

  test("どれだけ遅くても、はずれの手を打たなければ、はずれの手を打った最も速いプレイより高く評価すること", () => {
    const slowest = calculateTsumeReversiPlayScore({
      ...perfectPlay,
      elapsedMs: Number.MAX_SAFE_INTEGER,
    });
    const fastestWithWrongMove = calculateTsumeReversiPlayScore({
      ...perfectPlay,
      elapsedMs: 0,
      wrongMoveCount: 1,
    });

    expect(slowest.total).toBeGreaterThan(fastestWithWrongMove.total);
    expect(getGameResultLevel(slowest.total)).toBe("good");
    expect(getGameResultLevel(fastestWithWrongMove.total)).toBe("clear");
  });
});

describe("calculateTsumeReversiTimeDeltaMs", () => {
  test("問題の作業の量から決まる基準時間との差を返すこと", () => {
    const delta = calculateTsumeReversiTimeDeltaMs({
      elapsedMs: 82_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
