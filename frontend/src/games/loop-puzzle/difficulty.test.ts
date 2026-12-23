import { difficultyLevels } from "@/games/difficulty";
import {
  assessLoopPuzzleDifficulty,
  listLoopPuzzleGenerationConditions,
  loopPuzzleLevelRequirements,
} from "@/games/loop-puzzle/difficulty";
import {
  analyzeLoopPuzzleBoard,
  type LoopPuzzleDifficultyAnalysis,
} from "@/games/loop-puzzle/problem/difficulty-analysis";
import researchCases from "@/games/loop-puzzle/problem/generation/research-difficulty-cases.json";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";

function outcomeOf(analysis: LoopPuzzleDifficultyAnalysis): string {
  const assessment = assessLoopPuzzleDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return assessment.difficulty;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

function analyzeResearchCase(level: string) {
  const researchCase = researchCases.cases.find((item) => item.level === level);
  const analysis = analyzeLoopPuzzleBoard(
    parseLoopPuzzleBoard(researchCase?.rows ?? ["."]),
  );
  if (analysis.status !== "analyzed") {
    throw new Error(`レベル ${level} の期待値を分析できない`);
  }
  return analysis;
}

describe("assessLoopPuzzleDifficulty", () => {
  test.each(researchCases.cases)(
    "調査の案C と同じレベルに分けること（$source）",
    ({ rows, level }) => {
      const outcome = outcomeOf(
        analyzeLoopPuzzleBoard(parseLoopPuzzleBoard(rows)),
      );

      expect(outcome).toBe(level);
    },
  );

  describe("L5 の盤面の、確かめる量だけを変えた場合", () => {
    const analysis = analyzeResearchCase("5");
    const { reading } = analysis;
    const [lookahead] = reading.stalls.filter(
      ({ kind }) => kind === "lookahead",
    );
    const otherStalls = reading.stalls.filter(
      ({ kind }) => kind !== "lookahead",
    );
    function withLookaheads(count: number): LoopPuzzleDifficultyAnalysis {
      return {
        ...analysis,
        reading: {
          ...reading,
          stalls: [
            ...otherStalls,
            ...(lookahead ? Array(count).fill(lookahead) : []),
          ],
        },
      };
    }
    function withExpertDepth(expert: number): LoopPuzzleDifficultyAnalysis {
      return {
        ...analysis,
        reading: {
          ...reading,
          lookaheadDepths: { ...reading.lookaheadDepths, expert },
        },
      };
    }

    test.each([
      ["先読みが2回の", withLookaheads(2), "5"],
      ["先読みが1回だけの", withLookaheads(1), "unlisted-combination"],
      [
        "内外を知っていれば2手先で足りる",
        withExpertDepth(2),
        "unlisted-combination",
      ],
      ["内外を知っていても5手先が要る", withExpertDepth(5), "requires-trial"],
      [
        "どのレベルにも無い広さの",
        { ...analysis, scale: { ...analysis.scale, columns: 8, rows: 9 } },
        "unlisted-combination",
      ],
    ])("%s 盤面を %s とすること", (_, changed, expected) => {
      const outcome = outcomeOf(changed);

      expect(outcome).toBe(expected);
    });
  });

  test.each(["invalid", "unsupported"] as const)(
    "%s の分析を、レベルに入れずに返すこと",
    (status) => {
      const outcome = outcomeOf({ status });

      expect(outcome).toBe(status);
    },
  );
});

describe("loopPuzzleLevelRequirements", () => {
  const requirements = difficultyLevels.map(
    ({ id }) => loopPuzzleLevelRequirements[id],
  );

  test("上のレベルほど、数字の割合の帯を上げず、盤面を狭くしないこと", () => {
    const clueShares = requirements.flatMap(({ features }) => [
      features.clueShare,
    ]);
    const areas = requirements.map(({ boardSizes }) =>
      Math.min(...boardSizes.map(({ columns, rows }) => columns * rows)),
    );

    expect(clueShares).toEqual(
      clueShares.toSorted(
        (left, right) =>
          right.minimum - left.minimum || right.maximum - left.maximum,
      ),
    );
    expect(areas).toEqual(areas.toSorted((left, right) => left - right));
  });
});

describe("listLoopPuzzleGenerationConditions", () => {
  test.each(difficultyLevels)(
    "$label の生成条件が、そのレベルの広さをどれも同じ数だけ巡回すること",
    ({ id }) => {
      const { boardSizes } = loopPuzzleLevelRequirements[id];

      const conditions = listLoopPuzzleGenerationConditions(id);

      const counts = boardSizes.map(
        ({ columns, rows }) =>
          conditions.filter(
            (condition) =>
              condition.columns === columns && condition.rows === rows,
          ).length,
      );
      expect(new Set(counts)).toEqual(
        new Set([conditions.length / boardSizes.length]),
      );
    },
  );
});
