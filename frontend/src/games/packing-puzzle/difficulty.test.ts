import { difficultyLevels } from "@/games/difficulty";
import {
  assessPackingPuzzleDifficulty,
  listPackingPuzzleCandidateConditions,
  packingPuzzleLevelCombinations,
} from "@/games/packing-puzzle/difficulty";
import {
  analyzePackingPuzzleDifficulty,
  type PackingPuzzleDifficultyAnalysis,
} from "@/games/packing-puzzle/problem/difficulty-analysis";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";

type Analyzed = Extract<
  PackingPuzzleDifficultyAnalysis,
  { status: "analyzed" }
>;

const levelFive: Analyzed = {
  status: "analyzed",
  scale: {
    rowCount: 8,
    columnCount: 8,
    openCellCount: 50,
    pieceCount: 9,
    solutionNodeCount: 100,
  },
  reading: {
    deepestReading: 4,
    keenDeepestReading: 4,
    stepCount: 5,
    lookaheadStepCount: 2,
    followStepCount: 2,
    heaviestSpotWeight: 30,
    imaginedPlacementCount: 50,
    settledBeforeDeepest: 0,
    widestSpotCandidateCount: 26,
    glanceRatio: 0.3,
  },
  readAttentively: () => [
    {
      deepestReading: 4,
      heaviestSpotWeight: 28,
      imaginedPlacementCount: 44,
    },
  ],
  expectedMistakeCount: 63,
};

const levelFour: Analyzed = {
  ...levelFive,
  scale: { ...levelFive.scale, columnCount: 7, pieceCount: 8 },
  reading: {
    ...levelFive.reading,
    deepestReading: 3,
    keenDeepestReading: 3,
    followStepCount: 1,
    heaviestSpotWeight: 20,
    imaginedPlacementCount: 26,
  },
  readAttentively: () => [
    {
      deepestReading: 3,
      heaviestSpotWeight: 18,
      imaginedPlacementCount: 24,
    },
  ],
  expectedMistakeCount: 28,
};

function withReading(
  analysis: Analyzed,
  reading: Partial<Analyzed["reading"]>,
): Analyzed {
  return { ...analysis, reading: { ...analysis.reading, ...reading } };
}

describe("assessPackingPuzzleDifficulty", () => {
  const classifiedCases = [
    ["8×8 で始めから枝分かれを比べ、また止まる", levelFive, "5"],
    ["7×8 で一本道を追う", levelFour, "4"],
    [
      "縦横を入れ替えた枠",
      {
        ...levelFour,
        scale: { ...levelFour.scale, rowCount: 7, columnCount: 8 },
      },
      "4",
    ],
  ] as const;

  test.each(classifiedCases)(
    "%sの盤面をレベルへ分類すること",
    (_, analysis, expected) => {
      const assessment = assessPackingPuzzleDifficulty(analysis);

      expect(assessment).toMatchObject({
        status: "classified",
        difficulty: expected,
      });
    },
  );

  const unlistedCases = [
    [
      "見落とさない人なら一本道で解ける、レベル5の盤面",
      withReading(levelFive, { keenDeepestReading: 3 }),
    ],
    [
      "1か所を絞るのに調べる置き方が多すぎる盤面",
      withReading(levelFive, { heaviestSpotWeight: 41 }),
    ],
    [
      "枝分かれを比べる前に1個でも置ける、レベル5の盤面",
      withReading(levelFive, { settledBeforeDeepest: 1 }),
    ],
    [
      "1つ見つけると残りがほどける、レベル5の盤面",
      withReading(levelFive, { followStepCount: 1 }),
    ],
    [
      "試すだけで埋まりやすい、レベル5の盤面",
      { ...levelFive, expectedMistakeCount: 35.9 },
    ],
    [
      "レベル5の半ばより試しにくい、レベル4の盤面",
      { ...levelFour, expectedMistakeCount: 48.1 },
    ],
    [
      "読みが深くても、レベル4・5 の広さに無い枠の盤面",
      { ...levelFive, scale: { ...levelFive.scale, columnCount: 5 } },
    ],
  ] as const;

  test.each(unlistedCases)("%sは、提供範囲の外とすること", (_, analysis) => {
    const assessment = assessPackingPuzzleDifficulty(analysis);

    expect(assessment).toMatchObject({
      status: "out-of-range",
      reason: "unlisted-combination",
    });
  });

  const attentiveCases = [
    ["レベル4の重さに収まる", 3, 28, 48, "out-of-range"],
    ["レベル2の読みでもレベル4の重さに収まる", 1, 28, 48, "out-of-range"],
    ["レベル2の読みでもレベル4の重さを超える", 1, 29, 48, "classified"],
    ["レベル2より軽い", 1, 1, 1, "out-of-range"],
    ["1か所の重さがレベル4の上限を超える", 3, 29, 48, "classified"],
    ["重さの合計がレベル4の上限を超える", 3, 28, 49, "classified"],
    ["同じ枝分かれが要る", 4, 12, 28, "classified"],
  ] as const;

  test.each(attentiveCases)(
    "見比べて分かることに気づいた人の読みが、%sレベル5の盤面を、$4 とすること",
    (_, deepestReading, heaviestSpotWeight, imaginedPlacementCount, expected) => {
      const assessment = assessPackingPuzzleDifficulty({
        ...levelFive,
        readAttentively: () => [
          ...levelFive.readAttentively(),
          { deepestReading, heaviestSpotWeight, imaginedPlacementCount },
        ],
      });

      expect(assessment.status).toBe(expected);
    },
  );

  const lowerLevelGrids = [
    [
      "どの置き場所も通るマスに気づくと、レベル2の読みで解け、重さはレベル3に収まる",
      "#AAA##B/#CA##BB/#CADBB#/CCADDE#/C#DDEEF/CGGDEEF/GGHHHFF/HHHIIII",
    ],
    [
      "1個分の空きの形を見比べると、レベル3の読みと重さに収まる",
      "#AABBB#/AAACB##/ADCCC#E/DDCCEEE/D#FFFF#/##GG#FH/##GGIHH/IIIIIHH",
    ],
  ] as const;

  test.each(lowerLevelGrids)(
    "レベル4の条件に合う、%s盤面を外すこと",
    (_, grid) => {
      const assessment = assessPackingPuzzleDifficulty(
        analyzePackingPuzzleDifficulty(parsePackingPuzzleGrid(grid)),
      );

      expect(assessment).toMatchObject({
        status: "out-of-range",
        reason: "reads-as-lower-level",
        features: { deepestReading: 3, keenDeepestReading: 3 },
      });
    },
  );

  const unassessedCases = [
    [{ status: "unsupported" }, "unsupported"],
    [{ status: "invalid", reason: "multiple-solutions" }, "invalid"],
  ] as const;

  test.each(unassessedCases)(
    "評価できない分析 %o を、最上位に入れず $1 として返すこと",
    (analysis, expected) => {
      const assessment = assessPackingPuzzleDifficulty(analysis);

      expect(assessment).toEqual({ status: expected });
    },
  );
});

describe("packingPuzzleLevelCombinations", () => {
  const combinations = difficultyLevels.map(
    ({ id }) => packingPuzzleLevelCombinations[id],
  );
  const lowerBounds = [
    [
      "いちばん狭い枠",
      combinations.map(
        ({ frameSizes: [[shorter, longer]] }) => shorter * longer,
      ),
    ],
    [
      "要る読みの深さ",
      combinations.map(({ deepestReading }) => deepestReading.minimum),
    ],
    [
      "見落とさない人にも要る読みの深さ",
      combinations.map(({ keenDeepestReading }) => keenDeepestReading.minimum),
    ],
    [
      "2個先以上を追う回数",
      combinations.map(({ followStepCount }) => followStepCount.minimum),
    ],
    [
      "重さの合計の下限",
      combinations.map(
        ({ imaginedPlacementCount }) => imaginedPlacementCount.minimum,
      ),
    ],
    [
      "重さの合計の上限",
      combinations.map(
        ({ imaginedPlacementCount }) => imaginedPlacementCount.maximum,
      ),
    ],
    [
      "1か所の重さの下限",
      combinations.map(({ heaviestSpotWeight }) => heaviestSpotWeight.minimum),
    ],
    [
      "1か所の重さの上限",
      combinations.map(({ heaviestSpotWeight }) => heaviestSpotWeight.maximum),
    ],
    [
      "誤りの多さの上限",
      combinations.map(
        ({ expectedMistakeRate }) => expectedMistakeRate.maximum,
      ),
    ],
    [
      "誤りの多さの下限",
      combinations.map(
        ({ expectedMistakeRate }) => expectedMistakeRate.minimum,
      ),
    ],
  ] as const;

  test.each(lowerBounds)("上のレベルほど%sを下げないこと", (_, bounds) => {
    const sorted = bounds.toSorted((first, second) => first - second);

    expect(bounds).toEqual(sorted);
  });

  test("隣のレベルと、枠の広さを1つ重ねること", () => {
    const sizeLists = combinations.map(({ frameSizes }) =>
      frameSizes.map(([shorter, longer]) => `${shorter}x${longer}`),
    );

    const sharedCounts = sizeLists
      .slice(1)
      .map(
        (sizes, index) =>
          sizes.filter((size) => sizeLists[index]!.includes(size)).length,
      );

    expect(sharedCounts).toEqual([1, 1, 1, 1]);
  });
});

describe("listPackingPuzzleCandidateConditions", () => {
  test("広さ・除くマスの数・穴の数のどの組も1回ずつ、広さを1つごとに替えて巡回すること", () => {
    const conditions = listPackingPuzzleCandidateConditions("4");

    expect(
      conditions
        .slice(0, 3)
        .map(({ rowCount, columnCount }) => `${columnCount}x${rowCount}`),
    ).toEqual(["6x7", "7x7", "7x8"]);
    expect(new Set(conditions.map((value) => JSON.stringify(value))).size).toBe(
      27,
    );
  });
});
