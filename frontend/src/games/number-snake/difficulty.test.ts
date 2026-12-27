import {
  assessNumberSnakeDifficulty,
  getNumberSnakeCandidateConditions,
  type NumberSnakeDifficulty,
} from "@/games/number-snake/difficulty";
import {
  analyzeNumberSnakeDifficulty,
  type NumberSnakeDifficultyAnalysis,
} from "@/games/number-snake/problem/difficulty-analysis";
import { decodeNumberSnakeProblem } from "@/games/number-snake/problem/encoded-path";
import researchCases from "@/games/number-snake/problem/generation/research-difficulty-cases.json";

type AnalyzedDifficulty = Extract<
  NumberSnakeDifficultyAnalysis,
  { status: "analyzed" }
>;

/** L5 の代表の読みの量を基に、確かめる量だけを変えた分析。 */
function analysisOf({
  size = 8,
  longestHiddenRunLength = 5,
  solvableInOrder = false,
  ...reading
}: Partial<
  AnalyzedDifficulty["reading"] & {
    size: number;
    longestHiddenRunLength: number;
    solvableInOrder: boolean;
  }
>): NumberSnakeDifficultyAnalysis {
  return {
    status: "analyzed",
    solvableInOrder,
    scale: { size, longestHiddenRunLength, hiddenNumberCount: 42 },
    reading: {
      cellReadingCount: 3,
      immediateContradictionCount: 4,
      lookaheadCount: 4,
      strongLookaheadCount: 3,
      maximumHeldNumberCount: 4,
      heldNumberCount: 13,
      entryRatio: 0.1,
      widestCandidateCount: 5.8,
      ...reading,
    },
  };
}

function outcomeOf(analysis: NumberSnakeDifficultyAnalysis): string {
  const assessment = assessNumberSnakeDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

/** 調査は、どのレベルにも入れない理由を分けていない。 */
function toResearchOutcome(outcome: string): string {
  return ["solvable-in-order", "unlisted-combination"].includes(outcome)
    ? "unlisted"
    : outcome;
}

describe("assessNumberSnakeDifficulty", () => {
  test.each(researchCases.cases)(
    "調査と同じレベルに分けること（レベル $level の候補 $candidateNumber）",
    ({ encodedPath, outcome }) => {
      const assessed = outcomeOf(
        analyzeNumberSnakeDifficulty(decodeNumberSnakeProblem(encodedPath)),
      );

      expect(toResearchOutcome(assessed)).toBe(outcome);
    },
  );

  const basicReading = {
    size: 5,
    longestHiddenRunLength: 3,
    cellReadingCount: 0,
    immediateContradictionCount: 0,
    lookaheadCount: 0,
    strongLookaheadCount: 0,
    maximumHeldNumberCount: 0,
    entryRatio: 0.75,
  };
  const hypothesis = {
    size: 7,
    lookaheadCount: 0,
    strongLookaheadCount: 0,
    maximumHeldNumberCount: 0,
  };
  const boundaryCases = [
    ["数字の読みだけの 5×5", basicReading, "level-1"],
    [
      "数字の読みだけで、抜けが4個続く",
      { ...basicReading, longestHiddenRunLength: 4 },
      "unlisted-combination",
    ],
    [
      "数字の読みだけで、入口が 0.75 より広い",
      { ...basicReading, entryRatio: 0.76 },
      "unlisted-combination",
    ],
    [
      "数字の読みだけで、入口が 0.4 より狭い",
      { ...basicReading, entryRatio: 0.39 },
      "unlisted-combination",
    ],
    [
      "マスの読みが1回だけ要る 5×5",
      { ...basicReading, cellReadingCount: 1 },
      "unlisted-combination",
    ],
    [
      "マスの読みが2回要る 5×5",
      { ...basicReading, cellReadingCount: 2 },
      "level-2",
    ],
    [
      "すぐ行き詰まる仮置きが1回の 7×7",
      { ...hypothesis, immediateContradictionCount: 1 },
      "unlisted-combination",
    ],
    [
      "すぐ行き詰まる仮置きが2回の 7×7",
      { ...hypothesis, immediateContradictionCount: 2 },
      "level-3",
    ],
    [
      "仮に置くのが先をたどる2回だけの 7×7",
      {
        size: 7,
        immediateContradictionCount: 0,
        lookaheadCount: 2,
        maximumHeldNumberCount: 3,
      },
      "unlisted-combination",
    ],
    [
      "仮に置くのが合わせて3回で、先を2回たどり頭に3個の 7×7",
      {
        size: 7,
        immediateContradictionCount: 1,
        lookaheadCount: 2,
        maximumHeldNumberCount: 3,
      },
      "level-4",
    ],
    [
      "先をたどる仮置きが2回で頭に4個",
      { lookaheadCount: 2, maximumHeldNumberCount: 4 },
      "unlisted-combination",
    ],
    [
      "仮に置くのが合わせて4回で、先を3回たどる",
      {
        immediateContradictionCount: 1,
        lookaheadCount: 3,
        maximumHeldNumberCount: 3,
      },
      "unlisted-combination",
    ],
    [
      "仮に置くのが合わせて5回で、先を3回たどり頭に3個",
      {
        immediateContradictionCount: 2,
        lookaheadCount: 3,
        maximumHeldNumberCount: 3,
      },
      "level-5",
    ],
    [
      "見つけにくい読みまで使うと、先をたどるのが1回になる 8×8",
      { strongLookaheadCount: 1 },
      "unlisted-combination",
    ],
    [
      "見つけにくい読みまで使うと、先をたどらずに解ける 7×7",
      {
        size: 7,
        immediateContradictionCount: 2,
        lookaheadCount: 1,
        strongLookaheadCount: 0,
        maximumHeldNumberCount: 2,
      },
      "unlisted-combination",
    ],
    ["先をたどる仮置きが6回", { lookaheadCount: 6 }, "level-5"],
    ["先をたどる仮置きが7回", { lookaheadCount: 7 }, "unlisted-combination"],
    [
      "先をたどる仮置きが3回で頭に2個",
      { lookaheadCount: 3, maximumHeldNumberCount: 2 },
      "unlisted-combination",
    ],
    [
      "先をたどる仮置きが3回で頭に7個",
      { lookaheadCount: 3, maximumHeldNumberCount: 7 },
      "unlisted-combination",
    ],
    [
      "先をたどる仮置きが3回の 7×7",
      { size: 7, lookaheadCount: 3 },
      "unlisted-combination",
    ],
    [
      "端から番号の順に置くだけで解ける",
      { solvableInOrder: true },
      "solvable-in-order",
    ],
  ] as const;

  test.each(boundaryCases)("%s盤面を %s にすること", (_, reading, expected) => {
    const outcome = outcomeOf(analysisOf(reading));

    expect(outcome).toBe(expected);
  });

  test.each(["unsupported", "invalid"] as const)(
    "分析できない盤面の状態 %s を、そのまま返すこと",
    (status) => {
      const assessment = assessNumberSnakeDifficulty({ status });

      expect(assessment).toEqual({ status });
    },
  );
});

describe("getNumberSnakeCandidateConditions", () => {
  const cases = [
    ["一辺が2種類のレベルで、一辺を先に巡回する", "2", 1, 6, 0],
    ["一巡したら、隠し方を次へ進める", "2", 2, 5, 1],
    ["隠し方が最後まで進んだら、始めに戻る", "5", 9, 8, 0],
  ] as const satisfies readonly (readonly [
    string,
    NumberSnakeDifficulty,
    number,
    number,
    number,
  ])[];

  test.each(cases)(
    "%sこと",
    (_, difficulty, candidateNumber, size, hidingConditionIndex) => {
      const conditions = getNumberSnakeCandidateConditions(
        difficulty,
        candidateNumber,
      );

      expect(conditions).toMatchObject({ size, hidingConditionIndex });
    },
  );
});
