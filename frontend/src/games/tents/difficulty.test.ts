import { difficultyLevels, type NumericRange } from "@/games/difficulty";
import {
  assessTentsDifficulty,
  canMatchTentsLevel,
  getTentsGenerationConditions,
  type TentsDifficulty,
  type TentsLevelCombination,
  tentsLevelCombinations,
} from "@/games/tents/difficulty";
import {
  analyzeTentsDifficulty,
  type TentsDifficultyAnalysis,
  type TentsReadingFeatures,
} from "@/games/tents/problem/difficulty-analysis";
import { createTentsReadingBoard } from "@/games/tents/problem/generation/reading-board";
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

describe("canMatchTentsLevel", () => {
  const classifiedCases = researchCases.cases.flatMap(
    ({ source, rows, level }) =>
      level === null ? [] : [[source, rows, level as TentsDifficulty] as const],
  );

  // 分類の全件は `assessTentsDifficulty` で確かめるので、ここは各レベルの代表だけにする。
  const representativeCases = difficultyLevels.flatMap(({ id }) =>
    classifiedCases.filter(([, , level]) => level === id).slice(0, 1),
  );

  test.each(representativeCases)(
    "レベルに分けられた盤面を、早く捨てないこと（%s）",
    (_, rows, level) => {
      const { board, solution } = parseTentsSolvedLayout(rows);

      const result = canMatchTentsLevel(
        createTentsReadingBoard(board),
        solution,
        level,
      );

      expect(result).toBe(true);
    },
  );

  test("上のレベルの盤面を、下のレベルの候補にしないこと", () => {
    const upperRows = classifiedCases.filter(([, , level]) => level === "5");

    const matched = upperRows.filter(([, rows]) => {
      const { board, solution } = parseTentsSolvedLayout(rows);
      return canMatchTentsLevel(createTentsReadingBoard(board), solution, "4");
    });

    expect(matched).toEqual([]);
  });
});

describe("getTentsGenerationConditions", () => {
  test.each(difficultyLevels)(
    "$label の一辺と木の付け方をすべて巡回すること",
    ({ id }) => {
      const conditions = Array.from({ length: 2_000 }, (_, index) =>
        getTentsGenerationConditions(id, index),
      );
      const { minimum, maximum } = tentsLevelCombinations[id].boardSize;

      const sizes = new Set(conditions.map(({ size }) => size));
      const placements = new Set(
        conditions.map(({ treePlacement }) => treePlacement),
      );

      expect([...sizes]).toEqual(
        Array.from(
          { length: maximum - minimum + 1 },
          (_, index) => minimum + index,
        ),
      );
      expect(placements.size).toBe(3);
    },
  );

  test("L5 の木の本数を、15本から21本まで1本きざみで巡回すること", () => {
    const treeCounts = Array.from(
      { length: 21 },
      (_, index) => getTentsGenerationConditions("5", index).treeCount,
    );

    expect([...new Set(treeCounts)]).toEqual([15, 16, 17, 18, 19, 20, 21]);
  });
});
