import { difficultyLevels } from "@/games/difficulty";
import {
  assessShikakuDifficulty,
  listShikakuGenerationConditions,
  type ShikakuDifficulty,
  type ShikakuLevelCombination,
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
      basicReadingCount: 20,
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
  test("調査の全問を、調査の値に基準表を当てたのと同じレベルに分けること", () => {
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
  const eitherReadingBoard = {
    ...easyBoard,
    entryRatio: 0.6,
    requiredReading: "must-cover-or-sole-reach",
    heldReadingCount: 1,
  } as const;
  const bothReadingsBoard = {
    ...easyBoard,
    rows: 8,
    columns: 8,
    clueCount: 10,
    averagePlacementCount: 4,
    entryRatio: 0.4,
    requiredReading: "must-cover-and-sole-reach",
    heldReadingCount: 2,
  } as const;
  const oneAheadBoard = {
    rows: 10,
    entryRatio: 0.3,
    requiredReading: "one-ahead",
    oneAheadCount: 1,
    deepLookaheadCount: 0,
    heldReadingCount: 3,
  } as const;
  const boundaryCases = [
    ["置き方1つで解ける盤面", "1", easyBoard],
    [
      "置き方1つで解けるが、置き方の平均が5の盤面",
      "unlisted-combination",
      { ...easyBoard, averagePlacementCount: 5 },
    ],
    ["2つの読みのどちらか1つで解ける盤面", "2", eitherReadingBoard],
    [
      "2つの読みのどちらか1つで解けるが、入口が6割を超える盤面",
      "unlisted-combination",
      { ...eitherReadingBoard, entryRatio: 0.61 },
    ],
    [
      "必ず入るマスでないと解けない盤面",
      "unlisted-combination",
      { ...eitherReadingBoard, requiredReading: "must-cover" },
    ],
    [
      "届くのは1つのマスでないと解けない盤面",
      "unlisted-combination",
      { ...eitherReadingBoard, requiredReading: "sole-reach" },
    ],
    ["2つの読みの両方が要る盤面", "3", bothReadingsBoard],
    [
      "2つの読みの両方が要るが、重ねる読みが1回の盤面",
      "unlisted-combination",
      { ...bothReadingsBoard, heldReadingCount: 1 },
    ],
    ["1手先が要る盤面", "4", oneAheadBoard],
    [
      "1手先が終盤にしか無い盤面",
      "unlisted-combination",
      { ...oneAheadBoard, oneAheadCount: 0 },
    ],
    [
      "1手先が要るが、重ねる読みが2回の盤面",
      "unlisted-combination",
      { ...oneAheadBoard, heldReadingCount: 2 },
    ],
    ["2手先以上が2回の盤面", "5", {}],
    ["2手先以上が1回の盤面", "unlisted-combination", { deepLookaheadCount: 1 }],
    [
      "重ねる読みが17回の盤面",
      "unlisted-combination",
      { heldReadingCount: 17 },
    ],
    ["入口が2割の盤面", "5", { entryRatio: 0.2 }],
    ["入口が2割を超える盤面", "unlisted-combination", { entryRatio: 0.21 }],
    ["幅1の帯が6割の盤面", "5", { stripRatio: 0.6 }],
    ["幅1の帯が6割を超える盤面", "monotonous-shapes", { stripRatio: 0.61 }],
  ] as const satisfies readonly (readonly [
    string,
    string,
    AnalysisOverrides,
  ])[];

  test.each(boundaryCases)("%s を %s に分けること", (_, expected, values) => {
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
  const combinations = difficultyLevels.map(
    ({ id }): ShikakuLevelCombination => shikakuLevelCombinations[id],
  );
  const cases = [
    [
      "盤面の広さの下限",
      combinations.map(({ boardSizes }) =>
        Math.min(...boardSizes.map(({ rows, columns }) => rows * columns)),
      ),
    ],
    [
      "置き方の平均の下限",
      combinations.map(
        ({ averagePlacementCount }) => averagePlacementCount.minimum,
      ),
    ],
    ["四角の数の下限", combinations.map(({ clueCount }) => clueCount.minimum)],
    ["入口の狭さ", combinations.map(({ entryRatio }) => -entryRatio.maximum)],
  ] as const;

  test.each(cases)("上のレベルほど%sを下げないこと", (_, values) => {
    const sorted = values.toSorted((left, right) => left - right);

    expect(values).toEqual(sorted);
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
