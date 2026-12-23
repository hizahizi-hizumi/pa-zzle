import { difficultyLevels } from "@/games/difficulty";
import {
  assessShikakuDifficulty,
  listShikakuGenerationConditions,
  type ShikakuDifficulty,
  shikakuLevelCombinations,
} from "@/games/shikaku/difficulty";
import {
  analyzeShikakuDifficulty,
  type ShikakuDifficultyAnalysis,
  type ShikakuReadingFeatures,
  type ShikakuScaleFeatures,
  type ShikakuShapeFeatures,
} from "@/games/shikaku/problem/difficulty-analysis";
import researchCases from "@/games/shikaku/problem/generation/research-difficulty-cases.json";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

type AnalysisOverrides = Partial<
  ShikakuScaleFeatures & ShikakuShapeFeatures & ShikakuReadingFeatures
>;

/** L5 の代表（10×12、2手先が2回）の量を基に、確かめる量だけを変えた分析。 */
function analysisOf({
  rows = 12,
  columns = 10,
  clueCount = 17,
  averagePlacementCount = 7.6,
  entryRatio = 0.05,
  stripRatio = 0.35,
  twoByTwoRatio = 0,
  commonestSizeRatio = 0.2,
  ...reading
}: AnalysisOverrides): ShikakuDifficultyAnalysis {
  return {
    status: "analyzed",
    solution: [],
    scale: {
      rows,
      columns,
      clueCount,
      averagePlacementCount,
      entryRatio,
      exactNodeCount: 30,
    },
    shape: { stripRatio, twoByTwoRatio, commonestSizeRatio },
    reading: {
      requiredReading: "two-ahead",
      oneAheadCount: 4,
      deepLookaheadCount: 2,
      threeAheadCount: 0,
      endgameLookaheadCount: 0,
      heldReadingCount: 10,
      narrowestLookaheadRatio: 0.02,
      ...reading,
    },
  };
}

function describeAssessment(analysis: ShikakuDifficultyAnalysis): string {
  const assessment = assessShikakuDifficulty(analysis);
  return assessment.status === "classified"
    ? assessment.difficulty
    : assessment.status === "out-of-range"
      ? assessment.reason
      : assessment.status;
}

describe("assessShikakuDifficulty", () => {
  test("調査の全問を、調査の案J と同じレベルに分けること", () => {
    const levels = researchCases.cases.map(({ board }) => {
      const assessment = assessShikakuDifficulty(
        analyzeShikakuDifficulty({
          board: parseShikakuBoard(board.split("/")),
        }),
      );
      return assessment.status === "classified"
        ? Number(assessment.difficulty)
        : null;
    });

    expect(levels).toEqual(researchCases.cases.map(({ level }) => level));
  });

  const easyBoard = {
    rows: 7,
    columns: 7,
    clueCount: 9,
    averagePlacementCount: 3.5,
    entryRatio: 0.6,
    requiredReading: "single-placement",
    oneAheadCount: 0,
    deepLookaheadCount: 0,
    heldReadingCount: 0,
  } as const;
  const boundaryCases = [
    ["2手先以上が2回の盤面", {}, "5"],
    ["2手先以上が1回の盤面", { deepLookaheadCount: 1 }, "unlisted-combination"],
    [
      "重ねる読みが17回の盤面",
      { heldReadingCount: 17 },
      "unlisted-combination",
    ],
    ["幅1の帯が6割の盤面", { stripRatio: 0.6 }, "5"],
    ["幅1の帯が6割を超える盤面", { stripRatio: 0.61 }, "monotonous-shapes"],
    [
      "1手先が終盤にしか無い 10×10 の盤面",
      {
        rows: 10,
        requiredReading: "one-ahead",
        oneAheadCount: 0,
        deepLookaheadCount: 0,
        heldReadingCount: 4,
      },
      "unlisted-combination",
    ],
    ["置き方1つで解ける 7×7 の盤面", easyBoard, "1"],
    [
      "置き方1つで解けるが、置き方の平均が5の盤面",
      { ...easyBoard, averagePlacementCount: 5 },
      "unlisted-combination",
    ],
    [
      "必ず入るマスが要る 7×7 の盤面",
      { ...easyBoard, requiredReading: "must-cover" },
      "2",
    ],
    [
      "必ず入るマスを使わず、届くのは1つだけで解ける盤面",
      { ...easyBoard, rows: 8, columns: 8, requiredReading: "sole-reach" },
      "unlisted-combination",
    ],
  ] as const satisfies readonly (readonly [
    string,
    AnalysisOverrides,
    string,
  ])[];

  test.each(boundaryCases)("%s を %s に分けること", (_, values, expected) => {
    const result = describeAssessment(analysisOf(values));

    expect(result).toBe(expected);
  });

  test.each(["invalid", "unsupported"] as const)(
    "分析の状態 %s をそのまま返すこと",
    (status) => {
      const result = describeAssessment({ status });

      expect(result).toBe(status);
    },
  );
});

describe("shikakuLevelCombinations", () => {
  test("上のレベルほど、盤面の広さと置き方の平均と四角の数の下限を下げないこと", () => {
    const lowerBounds = difficultyLevels.map(({ id }) => {
      const { boardSizes, averagePlacementCount, clueCount } =
        shikakuLevelCombinations[id];
      return [
        Math.min(...boardSizes.map(({ rows, columns }) => rows * columns)),
        averagePlacementCount.minimum,
        clueCount.minimum,
      ];
    });

    const isNonDecreasing = [0, 1, 2].map((column) =>
      lowerBounds.every(
        (bounds, index) =>
          index === 0 || bounds[column]! >= lowerBounds[index - 1]![column]!,
      ),
    );

    expect(isNonDecreasing).toEqual([true, true, true]);
  });
});

describe("listShikakuGenerationConditions", () => {
  const cases = [
    ["1", ["7x7"], { small: 1, medium: 1, large: 1 }],
    ["5", ["10x10", "10x12"], { large: 2, medium: 1, "extra-large": 1 }],
  ] as const satisfies readonly [
    ShikakuDifficulty,
    readonly string[],
    Record<string, number>,
  ][];

  test.each(cases)(
    "レベル %s では盤の大きさ %j を1つおきに替え、数の選び方を %j の割合で巡回すること",
    (difficulty, sizes, profileCounts) => {
      const conditions = listShikakuGenerationConditions(difficulty);

      expect(
        conditions.map(({ rows, columns }) => `${columns}x${rows}`),
      ).toEqual(conditions.map((_, index) => sizes[index % sizes.length]));
      expect(
        Object.fromEntries(
          Object.keys(profileCounts).map((profile) => [
            profile,
            conditions.filter(({ areaProfile }) => areaProfile === profile)
              .length / sizes.length,
          ]),
        ),
      ).toEqual(profileCounts);
    },
  );
});
