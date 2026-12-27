import { getGameResultLevel } from "@/games/result";
import type { TentsSolveWorkload } from "@/games/tents/problem/problem";
import {
  calculateTentsPlayScore,
  calculateTentsSpeedFullScoreMs,
  calculateTentsSpeedScoreRule,
  calculateTentsTimeDeltaMs,
} from "@/games/tents/score";

const lightWorkload = {
  treeCount: 9,
  basicRoundCount: 5,
  stallCount: 1,
  combiningStallCount: 0,
};
const lightFullScoreMs = 85_000;
const heavyWorkload = {
  treeCount: 17,
  basicRoundCount: 8,
  stallCount: 8,
  combiningStallCount: 5,
};
const heavyFullScoreMs = 289_000;

describe("calculateTentsSpeedFullScoreMs", () => {
  const cases = [
    ["木のまわりを読むだけの問題", lightWorkload, lightFullScoreMs],
    ["行や列と木を合わせて読む問題", heavyWorkload, heavyFullScoreMs],
  ] as const;

  test.each(cases)(
    "%s の基準時間を、盤面把握・木・探し直し・読む所から求めること",
    (_, workload, expected) => {
      const result = calculateTentsSpeedFullScoreMs(workload);

      expect(result).toBe(expected);
    },
  );
});

describe("calculateTentsSpeedScoreRule", () => {
  test("基準時間の2倍で0点になる規則を返すこと", () => {
    const result = calculateTentsSpeedScoreRule(lightWorkload);

    expect(result).toEqual({
      fullScoreMs: lightFullScoreMs,
      zeroScoreMs: lightFullScoreMs * 2,
    });
  });
});

describe("calculateTentsTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const result = calculateTentsTimeDeltaMs({
      elapsedMs: 65_000,
      workload: lightWorkload,
    });

    expect(result).toBe(-20_000);
  });
});

type PlayExample = {
  elapsedRatio: number;
  removedTentCount: number;
  alreadyPitchedRemovedTentCount: number;
};

function scorePlay(
  {
    elapsedRatio,
    removedTentCount,
    alreadyPitchedRemovedTentCount,
  }: PlayExample,
  workload: TentsSolveWorkload = lightWorkload,
): number {
  return calculateTentsPlayScore({
    elapsedMs: calculateTentsSpeedFullScoreMs(workload) * elapsedRatio,
    removedTentCount,
    alreadyPitchedRemovedTentCount,
    workload,
  }).total;
}

describe("calculateTentsPlayScore", () => {
  test("基準時間内に外さずに解いたプレイを、正確さ60点と速さ40点の満点にすること", () => {
    const result = calculateTentsPlayScore({
      elapsedMs: lightFullScoreMs,
      removedTentCount: 0,
      alreadyPitchedRemovedTentCount: 0,
      workload: lightWorkload,
    });

    expect(result).toEqual({
      total: 100,
      breakdown: { accuracy: 60, speed: 40 },
    });
  });

  const accuracyCases = [
    ["別々に2個外した", 2, 0, 50],
    ["考え違い1つから張った12個を外した", 12, 11, 44],
    ["別々に13個外した", 13, 0, 0],
  ] as const;

  test.each(accuracyCases)(
    "%s プレイの正確さを、1個5点、考え違いと数えた時に張ってあったテントは1個1点で引き、0点より下げないこと",
    (_, removedTentCount, alreadyPitchedRemovedTentCount, expected) => {
      const { breakdown } = calculateTentsPlayScore({
        elapsedMs: lightFullScoreMs,
        removedTentCount,
        alreadyPitchedRemovedTentCount,
        workload: lightWorkload,
      });

      expect(breakdown.accuracy).toBe(expected);
    },
  );

  describe("基準時間に対して同じ割合で解いた場合", () => {
    const play = {
      elapsedRatio: 1.5,
      removedTentCount: 1,
      alreadyPitchedRemovedTentCount: 0,
    };

    test("作業の量が違う問題でも同じ点にすること", () => {
      const heavyScore = scorePlay(play, heavyWorkload);
      const lightScore = scorePlay(play);

      expect(heavyScore).toBe(lightScore);
    });
  });
});

describe("代表的なプレイ例", () => {
  function createPlay(
    elapsedRatio: number,
    removedTentCount: number,
    alreadyPitchedRemovedTentCount = 0,
  ): PlayExample {
    return { elapsedRatio, removedTentCount, alreadyPitchedRemovedTentCount };
  }
  const plays = {
    fastReading: createPlay(0.8, 0),
    slightlySlowReading: createPlay(1.2, 0),
    slowReading: createPlay(1.4, 0),
    verySlowReading: createPlay(2.5, 0),
    oneMistapNoticedLater: createPlay(0.9, 1),
    twoMistapsNoticedLater: createPlay(1, 2),
    oneWrongAssumption: createPlay(1, 12, 11),
    fastGuessing: createPlay(0.6, 30, 24),
    heavyGuessing: createPlay(1.5, 50, 42),
    restartWithTenTents: createPlay(1.3, 10, 9),
  };

  const levelCases = [
    ["速く、外さずに読んで張った", plays.fastReading, "perfect"],
    ["少し遅いが、外さずに読んで張った", plays.slightlySlowReading, "great"],
    ["押し間違いに後で気づいて1個外した", plays.oneMistapNoticedLater, "great"],
    [
      "押し間違いに後で気づいて、別々に2個外した",
      plays.twoMistapsNoticedLater,
      "great",
    ],
    ["遅いが、外さずに読んで張った", plays.slowReading, "good"],
    ["1つの考え違いから張った12個を外した", plays.oneWrongAssumption, "good"],
    ["速いが、当てずっぽうで6回張り直した", plays.fastGuessing, "clear"],
    ["とても遅い", plays.verySlowReading, "clear"],
    ["テントを10個張った後で盤面を戻した", plays.restartWithTenTents, "clear"],
  ] as const;

  test.each(levelCases)("%s プレイを %s にすること", (_, play, level) => {
    const resultLevel = getGameResultLevel(scorePlay(play));

    expect(resultLevel).toBe(level);
  });

  const higherCases = [
    [
      "外さずに遅い",
      plays.slowReading,
      "速いが当てずっぽうの",
      plays.fastGuessing,
    ],
    [
      "とても遅くても外さずに解き切った",
      plays.verySlowReading,
      "当てずっぽうを重ねた",
      plays.heavyGuessing,
    ],
    [
      "1つの考え違いから張ったテントを外した",
      plays.oneWrongAssumption,
      "同じ数を別々に外した",
      createPlay(1, 12),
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
});
