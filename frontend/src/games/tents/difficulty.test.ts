import { difficultyLevels, type NumericRange } from "@/games/difficulty";
import {
  assessTentsDifficulty,
  type TentsLevelCombination,
  tentsLevelCombinations,
} from "@/games/tents/difficulty";
import {
  analyzeTentsDifficulty,
  type TentsDifficultyAnalysis,
  type TentsReadingFeatures,
} from "@/games/tents/problem/difficulty-analysis";
import researchCases from "@/games/tents/problem/generation/research-difficulty-cases.json";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";

/** L4 の代表（10×10）の読みの量を基に、確かめる量だけを変えた分析。 */
function analysisOf(
  reading: Partial<TentsReadingFeatures>,
): TentsDifficultyAnalysis {
  return {
    status: "analyzed",
    requiresTrial: false,
    scale: { size: 10, treeCount: 18, treesideCellCount: 50 },
    reading: {
      deepestReadingDepth: 4,
      stallCount: 6,
      pairingStallCount: 2,
      combiningStallCount: 2,
      matchedTentCount: 3,
      basicRoundCount: 8,
      entryRatio: 0.08,
      narrowestStallRatio: 0.03,
      needsPairing: true,
      hasUniquePairing: true,
      deepestBeforeEndgame: true,
      pairingBeforeEndgame: true,
      ...reading,
    },
  };
}

function describeAssessment(analysis: TentsDifficultyAnalysis): string {
  const assessment = assessTentsDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return assessment.difficulty;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

describe("assessTentsDifficulty", () => {
  test.each(researchCases.cases)(
    "調査と同じレベルに分けること（$source）",
    ({ rows, level }) => {
      const { board } = parseTentsSolvedLayout(rows);

      const assessment = assessTentsDifficulty(
        analyzeTentsDifficulty({ board }),
      );

      expect(
        assessment.status === "classified" ? assessment.difficulty : null,
      ).toBe(level);
    },
  );

  const cases: [string, TentsDifficultyAnalysis, string][] = [
    ["L4 の代表", analysisOf({}), "4"],
    [
      "組を使わずに解ける盤面",
      analysisOf({ needsPairing: false }),
      "unlisted-combination",
    ],
    [
      "組の付け方が2通り以上ある盤面",
      analysisOf({ hasUniquePairing: false }),
      "unlisted-combination",
    ],
    [
      "いちばん深い読みが終盤にだけ要る盤面",
      analysisOf({ deepestBeforeEndgame: false }),
      "unlisted-combination",
    ],
    [
      "組の読みが終盤にだけ要る盤面",
      analysisOf({ pairingBeforeEndgame: false }),
      "unlisted-combination",
    ],
    [
      "手詰まりが L4 の上限を超える盤面",
      analysisOf({ stallCount: 10 }),
      "unlisted-combination",
    ],
    [
      "3手先以上が要る盤面",
      { ...analysisOf({}), requiresTrial: true } as TentsDifficultyAnalysis,
      "requires-trial",
    ],
    ["読みで解けない盤面", { status: "unsupported" }, "unsupported"],
    ["答えが1つに決まらない盤面", { status: "invalid" }, "invalid"],
  ];

  test.each(cases)("%s を分けること", (_, analysis, expected) => {
    const result = describeAssessment(analysis);

    expect(result).toBe(expected);
  });
});

describe("tentsLevelCombinations", () => {
  const nonDecreasingKeys = [
    "boardSize",
    "deepestReadingDepth",
    "stallCount",
    "pairingStallCount",
    "combiningStallCount",
    "matchedTentCount",
  ] as const satisfies readonly (keyof TentsLevelCombination)[];

  test.each(nonDecreasingKeys)(
    "%s の範囲を、上のレベルほど下げないこと",
    (key) => {
      const ranges: NumericRange[] = difficultyLevels.map(
        ({ id }) => tentsLevelCombinations[id][key],
      );

      const lowered = ranges.slice(1).filter((range, index) => {
        const previous = ranges[index];
        return (
          previous !== undefined &&
          (range.minimum < previous.minimum || range.maximum < previous.maximum)
        );
      });

      expect(lowered).toEqual([]);
    },
  );
});
