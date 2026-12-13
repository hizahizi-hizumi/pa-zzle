import {
  assessMagicSquareDifficulty,
  classifyMagicSquareReading,
  classifyMagicSquareReadingOnBoard,
  hasMagicSquareDeepPlace,
  isInMagicSquareLevelBand,
  isMagicSquareFirstPlaceDeep,
  MAGIC_SQUARE_SWEEP_LIMIT,
  magicSquareLevelReadings,
} from "@/games/magic-square/difficulty";
import {
  analyzeMagicSquareDifficulty,
  type MagicSquareDifficultyAnalysis,
  type MagicSquareReadingFeatures,
  measureMagicSquareReading,
  measureMagicSquareVirtualReading,
} from "@/games/magic-square/problem/difficulty-analysis";
import reference from "@/games/magic-square/problem/generation/difficulty-reference.json";
import { magicSquareReadingParts } from "@/games/magic-square/problem/generation/reading-parts";
import type { MagicSquareGrid } from "@/games/magic-square/problem/generation/solver";

// 期待値は docs/パズル/導入調査/魔方陣/調査コード/magic_square_difficulty.py（版 8）の level_v6_raw・single_level_v6・
// band_reason・classify_v6 と、部品の2つ・3つの組み合わせで基準とレベルが違った最初の組（agreement_combos）。
// レベルの文字列は部品の並びで、レベルが無ければ `-`。

type ReferenceCase = (typeof reference.cases)[number];

const cases = reference.cases.map((entry) => [entry.id, entry] as const);

function analyzeValidProblem(
  size: number,
  givens: MagicSquareGrid,
): Extract<MagicSquareDifficultyAnalysis, { status: "analyzed" }> {
  const analysis = analyzeMagicSquareDifficulty(size, givens);
  if (analysis.status !== "analyzed") {
    throw new Error(`Unexpected invalid problem: ${givens.join(".")}`);
  }
  return analysis;
}

/** 調査コードの期待値と、同じ問題を解析した結果。 */
const analyzedCases = reference.cases.map(
  (entry) =>
    [entry.id, entry, analyzeValidProblem(entry.size, entry.givens)] as const,
);

function toLevelNumber(level: string | null): number | null {
  return level === null ? null : Number(level);
}

function toLevelMark(level: string | null): string {
  return level ?? "-";
}

const baseFeatures: MagicSquareReadingFeatures = {
  status: "solved",
  entryCellCount: 0,
  firstTier: 2,
  firstSweeps: 1,
  tierMax: 2,
  placeCount: 4,
  stuckPlaceCount: 2,
  tier3PlaceCount: 0,
  tier2SweepsMax: 1,
  tier3SweepsMax: 0,
  stuckSweepsMax: 1,
  stuckSweepTotal: 2,
  reworkedPlaceCount: 0,
  threeSweepPlaceCount: 0,
  hiddenOnlyPlaceCount: 0,
  lockPlaceCount: 0,
  chainLineCountMax: 0,
  combinationCountMedian: 2,
  combinationCountMax: 3,
};

describe("magicSquareLevelReadings", () => {
  test("どの2つのレベルの条件も重ならないこと", () => {
    const readings = Object.entries(magicSquareLevelReadings);
    const overlappingPairs = readings.flatMap(([id, reading], index) =>
      readings
        .slice(index + 1)
        .filter(
          ([, other]) =>
            reading.tierMax.minimum <= other.tierMax.maximum &&
            other.tierMax.minimum <= reading.tierMax.maximum &&
            reading.entry === other.entry &&
            reading.deepPlace === other.deepPlace &&
            reading.firstPlaceDeep === other.firstPlaceDeep,
        )
        .map(([otherId]) => `${id}/${otherId}`),
    );

    expect(overlappingPairs).toEqual([]);
  });
});

describe("classifyMagicSquareReading", () => {
  const ladderCases = [
    [
      "段1だけで解ける読みをレベル1にすること",
      { entryCellCount: 3, firstTier: 1, tierMax: 1, tier2SweepsMax: 0 },
      { level: "1" },
    ],
    [
      "入口があって深い所の無い読みをレベル2にすること",
      { entryCellCount: 2, firstTier: 1 },
      { level: "2" },
    ],
    ["入口も深い所も無い読みをレベル3にすること", {}, { level: "3" }],
    [
      "入口が無く、途中に段2で3巡の所がある読みをレベル4にすること",
      { tier2SweepsMax: 3, stuckSweepsMax: 3 },
      { level: "4" },
    ],
    [
      "入口が無く、最初の所が段3の読みをレベル5にすること",
      { firstTier: 3, tierMax: 3, tier3PlaceCount: 1, tier3SweepsMax: 1 },
      { level: "5" },
    ],
    [
      "入口があって深い所もある読みを、どのレベルにも当てないこと",
      { entryCellCount: 1, firstTier: 1, tierMax: 3, tier3PlaceCount: 1 },
      { level: null, reason: "unlisted-combination" },
    ],
    [
      "段4が要る読みを long-line にすること",
      { tierMax: 4 },
      { level: null, reason: "long-line" },
    ],
    [
      "巡が上限を超える読みを too-deep にすること",
      { tier2SweepsMax: 5, stuckSweepsMax: 5 },
      { level: null, reason: "too-deep" },
    ],
    [
      "読み切れない読みを requires-trial にすること",
      { status: "stuck" },
      { level: null, reason: "requires-trial" },
    ],
  ] as const;

  test.each(ladderCases)("%s", (_, overrides, expected) => {
    const result = classifyMagicSquareReading(
      { ...baseFeatures, ...overrides },
      MAGIC_SQUARE_SWEEP_LIMIT,
    );

    expect(result).toEqual(expected);
  });

  describe("巡の上限を当てない場合", () => {
    const deep = {
      ...baseFeatures,
      firstSweeps: 5,
      tier2SweepsMax: 5,
      stuckSweepsMax: 5,
    };

    test("巡が上限を超えてもレベルを付けること", () => {
      const result = classifyMagicSquareReading(deep, null);

      expect(result).toEqual({ level: "5" });
    });
  });
});

describe("hasMagicSquareDeepPlace", () => {
  const cases = [
    [
      "段2の所が2巡までで段3の所が無い読みを深くないとすること",
      { tier2SweepsMax: 2 },
      false,
    ],
    ["段2で3巡の所がある読みを深いとすること", { tier2SweepsMax: 3 }, true],
    [
      "段3の所がある読みを深いとすること",
      { tierMax: 3, tier3PlaceCount: 1, tier3SweepsMax: 1 },
      true,
    ],
  ] as const;

  test.each(cases)("%s", (_, overrides, expected) => {
    const deep = hasMagicSquareDeepPlace({ ...baseFeatures, ...overrides });

    expect(deep).toBe(expected);
  });
});

describe("isMagicSquareFirstPlaceDeep", () => {
  const cases = [
    [
      "最初の所が段1なら巡が多くても深くないとすること",
      { firstTier: 1, firstSweeps: 3 },
      false,
    ],
    [
      "最初の所が段2で2巡なら深くないとすること",
      { firstTier: 2, firstSweeps: 2 },
      false,
    ],
    [
      "最初の所が段2で3巡なら深いとすること",
      { firstTier: 2, firstSweeps: 3 },
      true,
    ],
    [
      "最初の所が段3なら1巡でも深いとすること",
      { firstTier: 3, firstSweeps: 1 },
      true,
    ],
  ] as const;

  test.each(cases)("%s", (_, overrides, expected) => {
    const firstDeep = isMagicSquareFirstPlaceDeep({
      ...baseFeatures,
      ...overrides,
    });

    expect(firstDeep).toBe(expected);
  });
});

describe("classifyMagicSquareReadingOnBoard", () => {
  test.each(analyzedCases)(
    "%s の基準のレベルと作るときの帯と仮想の列を足したレベルが調査コードと同じこと",
    (_, entry, { features }) => {
      const { level } = classifyMagicSquareReadingOnBoard(
        features.reading,
        () => features.virtualReading,
        { sweepLimit: MAGIC_SQUARE_SWEEP_LIMIT, boardSize: entry.size },
      );
      const virtualLevel =
        features.virtualReading === null
          ? null
          : classifyMagicSquareReading(
              features.virtualReading,
              MAGIC_SQUARE_SWEEP_LIMIT,
            ).level;

      expect({
        level: toLevelNumber(level),
        band:
          level === null || isInMagicSquareLevelBand(features.reading, level)
            ? null
            : "near-boundary",
        virtualLevel: toLevelNumber(virtualLevel),
      }).toEqual({
        level: entry.singleLevel,
        band: entry.band,
        virtualLevel: entry.virtualLevel,
      });
    },
  );

  test.each(cases)(
    "%s を34の部品で読んだレベル（巡の上限を当てない）が調査コードと同じこと",
    (_, entry) => {
      const levels = magicSquareReadingParts.map(({ options }) => {
        const reading = measureMagicSquareReading(
          entry.size,
          entry.givens,
          options,
        );
        const measureVirtual = () =>
          measureMagicSquareVirtualReading(entry.size, entry.givens, options);
        const { level } = classifyMagicSquareReadingOnBoard(
          reading,
          measureVirtual,
          { sweepLimit: null, boardSize: entry.size },
        );
        const virtual = measureVirtual();
        return {
          level: toLevelMark(level),
          virtualLevel:
            virtual === null
              ? ""
              : toLevelMark(classifyMagicSquareReading(virtual, null).level),
        };
      });

      expect({
        levels: levels.map(({ level }) => level).join(""),
        virtualLevels: levels.map(({ virtualLevel }) => virtualLevel).join(""),
      }).toEqual({
        levels: entry.partLevels,
        virtualLevels: entry.partVirtualLevels ?? "",
      });
    },
  );
});

describe("assessMagicSquareDifficulty", () => {
  // 部品の組み合わせを全部確かめる前に決まる候補と、組み合わせの途中で違うレベルになる候補のうち確かめる組み合わせが
  // 少ないものと、組み合わせの全部で一致する候補のうち読むのが軽いもの。
  // ほかの範囲内の候補は scripts/analyze-magic-square-difficulty.ts の reference で確かめる。
  const MAXIMUM_CHECKED_COMBINATIONS = 500;
  const lightClassifiedIds = new Set(["ms4-T1-k0-1", "ms5-T2-k1-13"]);
  const assessedCases = analyzedCases
    .filter(
      ([, entry]) =>
        entry.combinations === null ||
        (entry.combinations.firstDisagreeing !== null &&
          entry.combinations.checked <= MAXIMUM_CHECKED_COMBINATIONS) ||
        lightClassifiedIds.has(entry.id),
    )
    .map(
      ([id, entry, analysis]) =>
        [
          id,
          analysis,
          {
            level: entry.level,
            reason: entry.reason,
            readingId: findReferenceDisagreeingReading(entry),
          },
        ] as const,
    );

  function findReferenceDisagreeingReading(entry: ReferenceCase) {
    if (entry.reason !== "reading-dependent") {
      return null;
    }
    // 部品の読みで基準と違えば、調査コードは組み合わせを読まないので、部品のレベルの並びから最初に違う部品を取る。
    const partIndex = [...entry.partLevels].findIndex(
      (level) => level !== String(entry.singleLevel),
    );
    return (
      entry.combinations?.firstDisagreeing ?? reference.parts[partIndex] ?? null
    );
  }

  test.each(assessedCases)(
    "%s のレベルと範囲外の理由と違うレベルになる最初の読み方が調査コードと同じこと",
    (_, analysis, expected) => {
      const assessment = assessMagicSquareDifficulty(analysis);

      expect({
        level:
          assessment.status === "classified"
            ? Number(assessment.difficulty)
            : null,
        reason: assessment.status === "out-of-range" ? assessment.reason : null,
        readingId:
          assessment.status === "out-of-range" &&
          assessment.reason === "reading-dependent"
            ? assessment.readingId
            : null,
      }).toEqual(expected);
    },
  );

  describe("答えが2つ以上ある場合", () => {
    const analysis = analyzeMagicSquareDifficulty(4, Array(16).fill(0));

    test("成立しない問題とすること", () => {
      const assessment = assessMagicSquareDifficulty(analysis);

      expect(assessment).toEqual({ status: "invalid" });
    });
  });
});
