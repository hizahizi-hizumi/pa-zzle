import { difficultyLevels } from "@/games/difficulty";
import {
  assessLightUpDifficulty,
  type LightUpDifficulty,
  lightUpLevelCombinations,
  listLightUpGenerationConditions,
} from "@/games/light-up/difficulty";
import {
  analyzeLightUpBoardRows,
  type LightUpDifficultyAnalysis,
} from "@/games/light-up/problem/difficulty-analysis";
import researchCases from "@/games/light-up/problem/generation/research-difficulty-cases.json";

type AnalyzedFeatures = Extract<
  LightUpDifficultyAnalysis,
  { status: "analyzed" }
>;

/** L5 の代表（10×10、2手先以上の手詰まり3回）の読みの量を基に、確かめる量だけを変えた分析。 */
function analysisOf({
  size = 10,
  unnumberedBlackShare = 0.6,
  ...reading
}: Partial<
  AnalyzedFeatures["reading"] & {
    size: number;
    unnumberedBlackShare: number;
  }
>): LightUpDifficultyAnalysis {
  return {
    status: "analyzed",
    requiresTrial: false,
    scale: {
      size,
      whiteCellCount: 66,
      blackCount: 34,
      clueCount: 13,
      unnumberedBlackShare,
      bulbCount: 20,
      exactNodeCount: 17,
    },
    reading: {
      lookaheadStallCount: 5,
      clueLookaheadStallCount: 2,
      lightLookaheadStallCount: 0,
      chainStallCount: 3,
      deepChainStallCount: 0,
      trialStallCount: 0,
      endgameStallCount: 0,
      deepestChainDepth: 1,
      sharpStallCount: 2,
      narrowestStallRatio: 0.05,
      entryRatio: 0.17,
      firstStallDecidedRatio: 0.43,
      basicRoundCount: 20,
      clueBulbCount: 8,
      lightBulbCount: 10,
      lightBulbShare: 0.5,
      ...reading,
    },
  };
}

function difficultyOf(analysis: LightUpDifficultyAnalysis): string {
  const assessment = assessLightUpDifficulty(analysis);
  return assessment.status === "classified"
    ? assessment.difficulty
    : assessment.status === "out-of-range"
      ? assessment.reason
      : assessment.status;
}

describe("assessLightUpDifficulty", () => {
  test.each(researchCases.cases)(
    "調査の案H と同じレベルに分けること（$source）",
    ({ rows, level }) => {
      const result = difficultyOf(analyzeLightUpBoardRows(rows));

      expect(result).toBe(
        level === "unlisted" ? "unlisted-combination" : String(level),
      );
    },
  );

  const boundaryCases = [
    ["2手先以上の手詰まりが2回の 10×10", { chainStallCount: 2 }, "4"],
    ["2手先以上の手詰まりが3回の 10×10", { chainStallCount: 3 }, "5"],
    [
      "2手先以上の手詰まりが3回の 9×9",
      { chainStallCount: 3, size: 9 },
      "unlisted-combination",
    ],
    [
      "2手先以上の手詰まりが3回で数字の無い割合が 0.55 未満",
      { chainStallCount: 3, unnumberedBlackShare: 0.54 },
      "unlisted-combination",
    ],
    [
      "2手先以上の手詰まりが3回で、終盤に4手先がある",
      { chainStallCount: 3, deepestChainDepth: 3 },
      "unlisted-combination",
    ],
    [
      "先読みの無い 7×7",
      {
        size: 7,
        unnumberedBlackShare: 0.4,
        lookaheadStallCount: 0,
        clueLookaheadStallCount: 0,
        chainStallCount: 0,
        entryRatio: 0.3,
      },
      "1",
    ],
    [
      "先読みの無い 7×7 で、終盤に4手先がある",
      {
        size: 7,
        unnumberedBlackShare: 0.4,
        lookaheadStallCount: 0,
        clueLookaheadStallCount: 0,
        chainStallCount: 0,
        deepestChainDepth: 3,
        entryRatio: 0.3,
      },
      "unlisted-combination",
    ],
    [
      "先読みの無い 7×7 で、入口が 0.2 より狭い",
      {
        size: 7,
        unnumberedBlackShare: 0.4,
        lookaheadStallCount: 0,
        clueLookaheadStallCount: 0,
        chainStallCount: 0,
        entryRatio: 0.19,
      },
      "unlisted-combination",
    ],
    [
      "先読みの無い 7×7 で、入口が 0.5 より広い",
      {
        size: 7,
        unnumberedBlackShare: 0.4,
        lookaheadStallCount: 0,
        clueLookaheadStallCount: 0,
        chainStallCount: 0,
        entryRatio: 0.51,
      },
      "unlisted-combination",
    ],
  ] as const;

  test.each(boundaryCases)("%s を %s に分けること", (_, reading, expected) => {
    const result = difficultyOf(analysisOf(reading));

    expect(result).toBe(expected);
  });

  const stateCases = [
    ["成り立たない盤面", { status: "invalid" }, "invalid"],
    ["読むモデルが止まる盤面", { status: "unsupported" }, "unsupported"],
    [
      "終盤より前に4手先が要る盤面",
      { ...analysisOf({}), requiresTrial: true },
      "requires-trial",
    ],
  ] as const;

  test.each(stateCases)("%s を %s と返すこと", (_, analysis, expected) => {
    const result = difficultyOf(analysis);

    expect(result).toBe(expected);
  });
});

describe("lightUpLevelCombinations", () => {
  const levels = difficultyLevels.map(({ id }) => id);

  test("上のレベルほど、盤面の一辺と数字の無い割合の帯の下限を下げないこと", () => {
    const lowerBounds = levels.map((level) => [
      lightUpLevelCombinations[level].boardSize.minimum,
      lightUpLevelCombinations[level].unnumberedBlackShare.minimum,
    ]);

    expect(lowerBounds).toEqual(
      [...lowerBounds].sort(
        (left, right) => left[0]! - right[0]! || left[1]! - right[1]!,
      ),
    );
  });
});

describe("listLightUpGenerationConditions", () => {
  const cases = [
    ["1", [6, 7], 144],
    ["3", [8, 9], 144],
    ["5", [10], 32],
  ] as const satisfies readonly [LightUpDifficulty, number[], number][];

  test.each(cases)(
    "レベル %s では一辺 %j の盤面だけを、%i 通り巡回すること",
    (difficulty, sizes, count) => {
      const conditions = listLightUpGenerationConditions(difficulty);

      expect(conditions).toHaveLength(count);
      expect(new Set(conditions.map(({ size }) => size))).toEqual(
        new Set(sizes),
      );
    },
  );

  test("レベル 4・5 では、1手先までで解けるときだけ外す外し方と数字を残す目安 0.6 を使わないこと", () => {
    const conditions = ["4", "5"].flatMap((difficulty) =>
      listLightUpGenerationConditions(difficulty as LightUpDifficulty),
    );

    expect(
      conditions.some(
        ({ clueRemovalCheck, clueKeepRatio }) =>
          clueRemovalCheck === "single-lookahead" || clueKeepRatio === 0.6,
      ),
    ).toBe(false);
  });
});
