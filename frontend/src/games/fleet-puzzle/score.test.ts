import type { FleetPuzzleSolveWorkload } from "@/games/fleet-puzzle/problem/problem";
import {
  calculateFleetPuzzlePlayScore,
  calculateFleetPuzzleSpeedScoreRule,
  calculateFleetPuzzleTimeDeltaMs,
} from "@/games/fleet-puzzle/score";
import { getGameResultLevel } from "@/games/result";

// レベル 1 とレベル 5 の問題集で、基準時間が中央の問題に近い作業の量。
const lightWorkload: FleetPuzzleSolveWorkload = {
  hiddenCellCount: 40,
  stallCount: 2,
  fleetReadingCount: 1,
  lookaheadCount: 0,
  deepLookaheadCount: 0,
};
const heavyWorkload: FleetPuzzleSolveWorkload = {
  hiddenCellCount: 96,
  stallCount: 10,
  fleetReadingCount: 6,
  lookaheadCount: 6,
  deepLookaheadCount: 2,
};

const lightFullScoreMs = 80_000;
const heavyFullScoreMs = 324_000;

describe("calculateFleetPuzzleSpeedScoreRule", () => {
  const cases = [
    ["先読みの無い問題", lightWorkload, lightFullScoreMs],
    ["1手先と2手先を読む問題", heavyWorkload, heavyFullScoreMs],
  ] as const;

  test.each(cases)(
    "%s で、盤面把握10秒に、見えていないマスと、考え直す所の時間を足し、その2倍で0点にすること",
    (_, workload, fullScoreMs) => {
      const rule = calculateFleetPuzzleSpeedScoreRule(workload);

      expect(rule).toEqual({ fullScoreMs, zeroScoreMs: fullScoreMs * 2 });
    },
  );
});

describe("calculateFleetPuzzleTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const delta = calculateFleetPuzzleTimeDeltaMs({
      elapsedMs: lightFullScoreMs - 10_000,
      workload: lightWorkload,
    });

    expect(delta).toBe(-10_000);
  });
});

type PlayExample = { elapsedRatio: number; retractedShipCount: number };

function scorePlay(
  { elapsedRatio, retractedShipCount }: PlayExample,
  workload = lightWorkload,
) {
  const { fullScoreMs } = calculateFleetPuzzleSpeedScoreRule(workload);
  return calculateFleetPuzzlePlayScore({
    elapsedMs: fullScoreMs * elapsedRatio,
    retractedShipCount,
    workload,
  });
}

describe("calculateFleetPuzzlePlayScore", () => {
  test("基準時間内に置き直さずに解いたプレイを、正確さ60点と速さ40点の満点にすること", () => {
    const score = scorePlay({ elapsedRatio: 1, retractedShipCount: 0 });

    expect(score).toEqual({
      total: 100,
      breakdown: { accuracy: 60, speed: 40 },
    });
  });

  test("置き直した船1隻につき3点を減らし、0点より下げないこと", () => {
    const accuracies = [2, 21].map(
      (retractedShipCount) =>
        scorePlay({ elapsedRatio: 1, retractedShipCount }).breakdown.accuracy,
    );

    expect(accuracies).toEqual([54, 0]);
  });

  test("基準時間に対して同じ割合なら、作業の量が違う問題でも同じ点にすること", () => {
    const play = { elapsedRatio: 1.5, retractedShipCount: 1 };

    const heavyScore = scorePlay(play, heavyWorkload);
    const score = scorePlay(play);

    expect(heavyScore).toEqual(score);
  });
});

describe("代表的なプレイ例", () => {
  const plays = {
    fastReading: { elapsedRatio: 0.8, retractedShipCount: 0 },
    slightlySlowReading: { elapsedRatio: 1.2, retractedShipCount: 0 },
    slowReading: { elapsedRatio: 1.5, retractedShipCount: 0 },
    verySlowReading: { elapsedRatio: 2.5, retractedShipCount: 0 },
    twoMistapsNoticedLater: { elapsedRatio: 1, retractedShipCount: 2 },
    oneMisreading: { elapsedRatio: 1, retractedShipCount: 3 },
    trialAndError: { elapsedRatio: 1.4, retractedShipCount: 3 },
    heavyTrialAndError: { elapsedRatio: 1.8, retractedShipCount: 10 },
  } satisfies Record<string, PlayExample>;

  const levelCases = [
    ["読み切って速い", plays.fastReading, "perfect"],
    ["読み切って少し遅い", plays.slightlySlowReading, "great"],
    [
      "押し間違いに後で気づいて2隻置き直した",
      plays.twoMistapsNoticedLater,
      "great",
    ],
    ["1か所の読み違いから3隻置き直した", plays.oneMisreading, "great"],
    ["読み切って遅い", plays.slowReading, "good"],
    ["試して直して遅くなった", plays.trialAndError, "clear"],
    ["試して直すことを重ねた", plays.heavyTrialAndError, "clear"],
  ] as const;

  test.each(levelCases)("%s プレイを %s にすること", (_, play, level) => {
    const result = getGameResultLevel(scorePlay(play).total);

    expect(result).toBe(level);
  });

  const higherCases = [
    [
      "読み切って遅い",
      plays.slowReading,
      "試して直して少し速い",
      plays.trialAndError,
    ],
    [
      "とても遅くても読み切った",
      plays.verySlowReading,
      "試して直すことを重ねた",
      plays.heavyTrialAndError,
    ],
  ] as const;

  test.each(higherCases)(
    "%s プレイを、%s プレイより高く評価すること",
    (_, higherPlay, __, lowerPlay) => {
      const higher = scorePlay(higherPlay).total;
      const lower = scorePlay(lowerPlay).total;

      expect(higher).toBeGreaterThan(lower);
    },
  );
});
