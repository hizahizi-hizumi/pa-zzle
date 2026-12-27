import type { LightUpSolveWorkload } from "@/games/light-up/problem/problem";
import {
  calculateLightUpPlayScore,
  calculateLightUpSpeedFullScoreMs,
  calculateLightUpSpeedScoreRule,
  calculateLightUpTimeDeltaMs,
} from "@/games/light-up/score";
import { getGameResultLevel } from "@/games/result";

// レベル 1 とレベル 5 の問題集で、基準時間が中央値の問題の作業の量。
const lightWorkload: LightUpSolveWorkload = {
  whiteCellCount: 24,
  basicRoundCount: 6,
  singleLookaheadStallCount: 0,
  chainStallCount: 0,
};
const heavyWorkload: LightUpSolveWorkload = {
  whiteCellCount: 72,
  basicRoundCount: 11,
  singleLookaheadStallCount: 1,
  chainStallCount: 3,
};

const lightFullScoreMs = 76_000;
const heavyFullScoreMs = 277_000;

describe("calculateLightUpSpeedFullScoreMs", () => {
  const cases = [
    ["先読みの無い問題", lightWorkload, lightFullScoreMs],
    ["1手先と2手先以上を読む問題", heavyWorkload, heavyFullScoreMs],
  ] as const;

  test.each(cases)(
    "%s で、盤面把握10秒に床・探し直す回数・先を読む所の時間を足すこと",
    (_, workload, expected) => {
      const result = calculateLightUpSpeedFullScoreMs(workload);

      expect(result).toBe(expected);
    },
  );

  test("2手先以上を読む所を、1手先を読む所より長く見積もること", () => {
    const single = calculateLightUpSpeedFullScoreMs({
      ...lightWorkload,
      singleLookaheadStallCount: 1,
    });
    const chain = calculateLightUpSpeedFullScoreMs({
      ...lightWorkload,
      chainStallCount: 1,
    });

    expect(chain).toBeGreaterThan(single);
  });
});

describe("calculateLightUpSpeedScoreRule", () => {
  test("基準時間の2倍で0点になる規則を返すこと", () => {
    const result = calculateLightUpSpeedScoreRule(lightWorkload);

    expect(result).toEqual({
      fullScoreMs: lightFullScoreMs,
      zeroScoreMs: lightFullScoreMs * 2,
    });
  });
});

describe("calculateLightUpTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const result = calculateLightUpTimeDeltaMs({
      elapsedMs: 60_000,
      workload: lightWorkload,
    });

    expect(result).toBe(-16_000);
  });
});

type PlayExample = {
  elapsedRatio: number;
  removedBulbCount: number;
};

function scorePlay(
  { elapsedRatio, removedBulbCount }: PlayExample,
  workload: LightUpSolveWorkload = lightWorkload,
): number {
  return calculateLightUpPlayScore({
    elapsedMs: calculateLightUpSpeedFullScoreMs(workload) * elapsedRatio,
    removedBulbCount,
    workload,
  }).total;
}

describe("calculateLightUpPlayScore", () => {
  test("基準時間内に外さずに解いたプレイを、正確さ60点と速さ40点の満点にすること", () => {
    const result = calculateLightUpPlayScore({
      elapsedMs: lightFullScoreMs,
      removedBulbCount: 0,
      workload: lightWorkload,
    });

    expect(result).toEqual({
      total: 100,
      breakdown: { accuracy: 60, speed: 40 },
    });
  });

  test("外したカメラ1台につき5点を減らし、0点より下げないこと", () => {
    const results = [2, 13].map((removedBulbCount) =>
      calculateLightUpPlayScore({
        elapsedMs: lightFullScoreMs,
        removedBulbCount,
        workload: lightWorkload,
      }),
    );

    expect(results.map(({ breakdown }) => breakdown.accuracy)).toEqual([50, 0]);
  });

  describe("基準時間に対して同じ割合で解いた場合", () => {
    const play = { elapsedRatio: 1.5, removedBulbCount: 1 };

    test("作業の量が違う問題でも同じ点にすること", () => {
      expect(scorePlay(play, heavyWorkload)).toBe(scorePlay(play));
    });
  });
});

describe("代表的なプレイ例", () => {
  const plays = {
    fastReading: { elapsedRatio: 0.8, removedBulbCount: 0 },
    slightlySlowReading: { elapsedRatio: 1.2, removedBulbCount: 0 },
    slowReading: { elapsedRatio: 1.4, removedBulbCount: 0 },
    verySlowReading: { elapsedRatio: 2.5, removedBulbCount: 0 },
    oneMistapNoticedLater: { elapsedRatio: 0.9, removedBulbCount: 1 },
    twoMistapsNoticedLater: { elapsedRatio: 1, removedBulbCount: 2 },
    threeTrialBulbs: { elapsedRatio: 1, removedBulbCount: 3 },
    fastTrialAndError: { elapsedRatio: 0.6, removedBulbCount: 6 },
    heavyTrialAndError: { elapsedRatio: 1.5, removedBulbCount: 10 },
    restartWithFiveBulbs: { elapsedRatio: 1.3, removedBulbCount: 5 },
  } satisfies Record<string, PlayExample>;

  const levelCases = [
    ["速く、外さずに読んで置いた", plays.fastReading, "perfect"],
    ["少し遅いが、外さずに読んで置いた", plays.slightlySlowReading, "great"],
    ["押し間違いに後で気づいて1台外した", plays.oneMistapNoticedLater, "great"],
    [
      "押し間違いに後で気づいて2台外した",
      plays.twoMistapsNoticedLater,
      "great",
    ],
    ["遅いが、外さずに読んで置いた", plays.slowReading, "good"],
    ["ほかのマスに試し置きして3台外した", plays.threeTrialBulbs, "good"],
    ["速いが、試し置きで6台外した", plays.fastTrialAndError, "clear"],
    ["とても遅い", plays.verySlowReading, "clear"],
    ["カメラを5台置いた後で盤面を戻した", plays.restartWithFiveBulbs, "clear"],
  ] as const;

  test.each(levelCases)("%s プレイを %s にすること", (_, play, level) => {
    const resultLevel = getGameResultLevel(scorePlay(play));

    expect(resultLevel).toBe(level);
  });

  const higherCases = [
    [
      "外さずに少し遅い",
      plays.slightlySlowReading,
      "速いが試し置きで何台も外した",
      plays.fastTrialAndError,
    ],
    [
      "外さずに遅い",
      plays.slowReading,
      "速いが試し置きで何台も外した",
      plays.fastTrialAndError,
    ],
    [
      "とても遅くても外さずに解き切った",
      plays.verySlowReading,
      "試し置きを重ねた",
      plays.heavyTrialAndError,
    ],
  ] as const;

  test.each(higherCases)(
    "%s プレイを、%s プレイより高く評価すること",
    (_, higherPlay, __, lowerPlay) => {
      const higherScore = scorePlay(higherPlay);
      const lowerScore = scorePlay(lowerPlay);

      expect(higherScore).toBeGreaterThan(lowerScore);
    },
  );

  describe("同じ速さで外したカメラの数だけが違う場合", () => {
    const removedBulbCounts = [0, 1, 2, 3, 6, 12];

    test("外したカメラが多いほど評価を下げること", () => {
      const scores = removedBulbCounts.map((removedBulbCount) =>
        scorePlay({ elapsedRatio: 1, removedBulbCount }),
      );

      expect(scores).toEqual([...scores].sort((left, right) => right - left));
      expect(new Set(scores).size).toBe(scores.length);
    });
  });
});
