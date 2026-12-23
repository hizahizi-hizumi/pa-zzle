import {
  assessShuttleParkingDifficulty,
  type ShuttleParkingDifficulty,
  shuttleParkingDifficultyCriteria,
} from "@/games/shuttle-parking/difficulty";
import type { ShuttleParkingDifficultyFeatures } from "@/games/shuttle-parking/problem/difficulty-analysis";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import {
  SHUTTLE_PARKING_COLORS,
  type ShuttleParkingCar,
} from "@/games/shuttle-parking/puzzle/lot";

function createProblemOfScale(
  level: ShuttleParkingDifficulty,
): ShuttleParkingProblem {
  const { size, carCount, colorCount } =
    shuttleParkingDifficultyCriteria[level].generationProfile;
  const cars = Array.from(
    { length: carCount.minimum },
    (_, index): ShuttleParkingCar => ({
      row: 0,
      column: 0,
      orientation: "horizontal",
      capacity: 2,
      color: SHUTTLE_PARKING_COLORS[index % colorCount]!,
    }),
  );
  return {
    lot: { size, openSides: ["top", "right"], cars },
    passengers: [],
    bayCount: 4,
  };
}

function analyzed(
  randomStuckRate: number,
  naturalStuckRate: number,
  lookAheadStuckRate: number,
): { status: "analyzed"; features: ShuttleParkingDifficultyFeatures } {
  return {
    status: "analyzed",
    features: { randomStuckRate, naturalStuckRate, lookAheadStuckRate },
  };
}

describe("assessShuttleParkingDifficulty", () => {
  test.each([
    ["1", 0.05, 0, 0],
    ["1", 0.5, 0.05, 0.05],
    ["2", 0.5, 0.06, 0],
    ["2", 0.5, 0.35, 0.1],
    ["3", 0.5, 0.36, 0.11],
    ["3", 0.5, 0.7, 0.3],
    ["4", 0.9, 0.71, 0.31],
    ["4", 0.9, 0.9, 0.6],
    ["5", 0.9, 0.91, 0.61],
    ["5", 1, 1, 1],
  ] as const)(
    "レベル%sの規模で、手詰まりになる割合がでたらめ%d・自然な手%d・先読み%dの問題をそのレベルとすること",
    (level, random, natural, lookAhead) => {
      const assessment = assessShuttleParkingDifficulty(
        createProblemOfScale(level),
        analyzed(random, natural, lookAhead),
      );

      expect(assessment).toEqual({ status: "classified", difficulty: level });
    },
  );

  test.each([
    ["何を出しても解ける", "1", 0, 0, 0],
    ["先を読んでも手詰まりになりやすい", "2", 0.5, 0.2, 0.2],
    ["自然な手で手詰まりになる割合が規模に合わない", "3", 0.5, 0.2, 0.2],
    ["少し読めば手詰まりにならない", "4", 0.9, 0.8, 0.2],
    ["少し読めば半分ほど解ける", "5", 0.9, 0.95, 0.5],
  ] as const)(
    "%s問題は、レベル%sの規模でもどのレベルにも置かないこと",
    (_, level, random, natural, lookAhead) => {
      const assessment = assessShuttleParkingDifficulty(
        createProblemOfScale(level),
        analyzed(random, natural, lookAhead),
      );

      expect(assessment).toEqual({
        status: "out-of-range",
        reason: "unlisted-combination",
      });
    },
  );

  test("調べきれない問題は、評価できないとすること", () => {
    const assessment = assessShuttleParkingDifficulty(
      createProblemOfScale("5"),
      { status: "unsupported", reason: "too-many-states" },
    );

    expect(assessment).toEqual({
      status: "unsupported",
      reason: "too-many-states",
    });
  });
});
