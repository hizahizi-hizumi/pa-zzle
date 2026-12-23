import type { SkyscrapersSolveWorkload } from "@/games/skyscrapers/problem/problem";
import {
  calculateSkyscrapersPlayScore,
  calculateSkyscrapersSpeedFullScoreMs,
  calculateSkyscrapersTimeDeltaMs,
} from "@/games/skyscrapers/score";

const lightWorkload: SkyscrapersSolveWorkload = {
  buildingCount: 16,
  lightStallCount: 3,
  heavyStallCount: 0,
  crossCheckCount: 0,
};
const heavyWorkload: SkyscrapersSolveWorkload = {
  buildingCount: 49,
  lightStallCount: 7,
  heavyStallCount: 7,
  crossCheckCount: 3,
};

type PlayExample = { elapsedRatio: number; retractionCount: number };

function scorePlay(
  { elapsedRatio, retractionCount }: PlayExample,
  workload = lightWorkload,
) {
  return calculateSkyscrapersPlayScore({
    elapsedMs: calculateSkyscrapersSpeedFullScoreMs(workload) * elapsedRatio,
    retractionCount,
    workload,
  });
}

describe("calculateSkyscrapersSpeedFullScoreMs", () => {
  const cases = [
    ["軽い並びだけを読む 4×4", lightWorkload, 82_000],
    ["多くの並びも突き合わせも読む 7×7", heavyWorkload, 412_000],
  ] as const;

  test.each(cases)(
    "%s で、盤面把握に建てるビルと読む所の時間を足すこと",
    (_, workload, expected) => {
      const result = calculateSkyscrapersSpeedFullScoreMs(workload);

      expect(result).toBe(expected);
    },
  );
});

describe("calculateSkyscrapersTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const result = calculateSkyscrapersTimeDeltaMs({
      elapsedMs: 60_000,
      workload: lightWorkload,
    });

    expect(result).toBe(-22_000);
  });
});

describe("calculateSkyscrapersPlayScore", () => {
  const breakdownCases = [
    ["基準時間以内に建て直さず解いた", 1, 0, { speed: 75, accuracy: 25 }],
    ["基準時間の1.2倍で3棟を建て直した", 1.2, 3, { speed: 60, accuracy: 19 }],
    ["基準時間の2倍で多く建て直した", 2, 20, { speed: 0, accuracy: 0 }],
  ] as const;

  test.each(breakdownCases)(
    "%s プレイの速さと正確さを返すこと",
    (_, elapsedRatio, retractionCount, expected) => {
      const { breakdown } = scorePlay({ elapsedRatio, retractionCount });

      expect(breakdown).toEqual(expected);
    },
  );

  test("基準時間に対して同じ割合なら、作業の量が違う問題でも同じ点にすること", () => {
    const play = { elapsedRatio: 1.4, retractionCount: 1 };

    const scores = [lightWorkload, heavyWorkload].map(
      (workload) => scorePlay(play, workload).total,
    );

    expect(scores[0]).toBe(scores[1]);
  });

  test("1回の読み違いで8棟を建て直しても、建て直さずに基準の1.5倍かけたプレイより高くすること", () => {
    const corrected = scorePlay({ elapsedRatio: 1, retractionCount: 8 });
    const slow = scorePlay({ elapsedRatio: 1.5, retractionCount: 0 });

    expect(corrected.total).toBeGreaterThan(slow.total);
  });
});
