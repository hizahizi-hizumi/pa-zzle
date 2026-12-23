import { difficultyLevels } from "@/games/difficulty";
import {
  assessFleetPuzzleDifficulty,
  listFleetPuzzleFleetGroups,
  listFleetPuzzleGenerationConditions,
} from "@/games/fleet-puzzle/difficulty";
import {
  analyzeFleetPuzzleDifficulty,
  type FleetPuzzleBoardScale,
  type FleetPuzzleDifficultyAnalysis,
  type FleetPuzzleReadingFeatures,
} from "@/games/fleet-puzzle/problem/difficulty-analysis";
import researchCases from "@/games/fleet-puzzle/problem/generation/research-difficulty-cases.json";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";

/** L5 の下限（10×10、先読み3回・うち2手先2回）の量を基に、確かめる量だけを変えた分析。 */
function analysisOf({
  size = 10,
  shownShipCellCount = 2,
  ...reading
}: Partial<
  FleetPuzzleReadingFeatures &
    Pick<FleetPuzzleBoardScale, "size" | "shownShipCellCount">
>): FleetPuzzleDifficultyAnalysis {
  return {
    status: "analyzed",
    scale: {
      size,
      shipCellCount: 20,
      givenCount: 4,
      shownShipCellCount,
      zeroClueCount: 2,
    },
    reading: {
      deepestLookahead: 2,
      shapeCount: 0,
      continuationCount: 0,
      placementCount: 1,
      placementTotal: 1,
      lineFillingCount: 0,
      oneStepCount: 1,
      oneStepFleetCount: 0,
      oneStepFleetTotal: 0,
      lookaheadCount: 3,
      deepLookaheadCount: 2,
      fleetReadingCount: 1,
      fleetReadingTotal: 1,
      stallTotal: 4,
      narrowestTrialRatio: 0.05,
      entryRatio: 0.4,
      requiresFleet: true,
      requiresShapes: true,
      ...reading,
    },
  };
}

function describeAssessment(analysis: FleetPuzzleDifficultyAnalysis): string {
  const assessment = assessFleetPuzzleDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

const withoutLookahead = {
  deepestLookahead: 0,
  oneStepCount: 0,
  lookaheadCount: 0,
  deepLookaheadCount: 0,
};
const withOneStep = { deepestLookahead: 1, deepLookaheadCount: 0 };

describe("assessFleetPuzzleDifficulty", () => {
  test.each(researchCases.cases)(
    "調査の案と同じレベルに分けること（$source）",
    ({ board, assessment }) => {
      const result = describeAssessment(
        analyzeFleetPuzzleDifficulty({ board: parseFleetPuzzleBoard(board) }),
      );

      expect(result).toBe(assessment);
    },
  );

  const boundaryCases = [
    ["先読み3回・2手先2回の 10×10", {}, "level-5"],
    [
      "2手先が1回だけの 10×10",
      { deepLookaheadCount: 1 },
      "unlisted-combination",
    ],
    ["2手先が2回の 9×9", { size: 9 }, "unlisted-combination"],
    [
      "入口が 0.5 を超える L5 の読み",
      { entryRatio: 0.51 },
      "unlisted-combination",
    ],
    ["3手先が要る盤面", { deepestLookahead: 3 }, "requires-trial"],
    [
      "一覧の1手先が要り、先読みが2回の 9×9",
      {
        ...withOneStep,
        size: 9,
        lookaheadCount: 2,
        oneStepFleetCount: 1,
        oneStepFleetTotal: 1,
      },
      "level-4",
    ],
    [
      "一覧の1手先が要り、先読みが1回の 9×9",
      {
        ...withOneStep,
        size: 9,
        lookaheadCount: 1,
        oneStepCount: 0,
        oneStepFleetCount: 1,
        oneStepFleetTotal: 1,
      },
      "unlisted-combination",
    ],
    [
      "数字の1手先と置き場所の読みが要る 9×9",
      { ...withOneStep, size: 9, lookaheadCount: 1 },
      "level-3",
    ],
    [
      "数字の1手先だけで解ける 9×9",
      {
        ...withOneStep,
        size: 9,
        lookaheadCount: 1,
        placementCount: 0,
        placementTotal: 0,
      },
      "unlisted-combination",
    ],
    [
      "終盤にだけ一覧の1手先が要る 9×9",
      { ...withOneStep, size: 9, lookaheadCount: 1, oneStepFleetTotal: 1 },
      "unlisted-combination",
    ],
    ["置き場所の読みが要る 7×7", { ...withoutLookahead, size: 7 }, "level-2"],
    [
      "終盤にだけ置き場所の読みが要る 7×7",
      { ...withoutLookahead, size: 7, placementCount: 0 },
      "level-1",
    ],
    [
      "先読みの無い 7×7 で、入口が 0.3 より狭い",
      {
        ...withoutLookahead,
        size: 7,
        placementCount: 0,
        entryRatio: 0.29,
      },
      "unlisted-combination",
    ],
    [
      "見えている形が無くても解ける 7×7",
      { ...withoutLookahead, size: 7, requiresShapes: false },
      "unlisted-combination",
    ],
    [
      "船の一覧が無くても解ける盤面",
      { requiresFleet: false },
      "unlisted-combination",
    ],
    [
      "船のマスが1つも見えていない盤面",
      { shownShipCellCount: 0 },
      "unlisted-combination",
    ],
  ] as const;

  test.each(boundaryCases)(
    "%s（%o）を %s とすること",
    (_, features, expected) => {
      const result = describeAssessment(analysisOf(features));

      expect(result).toBe(expected);
    },
  );

  test.each(["invalid", "unsupported"] as const)(
    "%s の分析を、難易度を付けずに返すこと",
    (status) => {
      const assessment = assessFleetPuzzleDifficulty(
        status === "invalid" ? { status, reason: "not-unique" } : { status },
      );

      expect(assessment).toEqual({ status });
    },
  );
});

describe("listFleetPuzzleGenerationConditions", () => {
  test.each(difficultyLevels)(
    "$label の候補番号が、大きさと船の一覧の組を一巡ずつ回ること",
    ({ id }) => {
      const groups = listFleetPuzzleFleetGroups(id);

      const conditions = listFleetPuzzleGenerationConditions(id);

      expect(conditions.map(({ size, fleet }) => ({ size, fleet }))).toEqual([
        ...groups,
        ...groups,
        ...groups,
      ]);
    },
  );
});
