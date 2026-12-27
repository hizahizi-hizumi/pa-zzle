import {
  analyzeTentsDifficulty,
  getTentsReadingDepth,
} from "@/games/tents/problem/difficulty-analysis";
import type { TentsReading } from "@/games/tents/problem/generation/human-solver";
import researchCases from "@/games/tents/problem/generation/research-difficulty-cases.json";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";

describe("analyzeTentsDifficulty", () => {
  const analyzedCases = researchCases.cases.flatMap(
    ({ source, rows, features }) =>
      features === undefined ? [] : [[source, rows, features] as const],
  );
  const ambiguousCases = researchCases.cases.flatMap(
    ({ source, rows, solutionCount }) =>
      solutionCount > 1 ? [[source, rows] as const] : [],
  );

  test.each(analyzedCases)(
    "調査と同じ読みの量になること（%s）",
    (_, rows, { deepestReading, treesideCellCount, entryRatio, ...counts }) => {
      const { board } = parseTentsSolvedLayout(rows);

      const analysis = analyzeTentsDifficulty({ board });

      expect(analysis).toMatchObject({
        status: "analyzed",
        requiresTrial:
          deepestReading === "three-step" || deepestReading === "four-step",
        scale: { size: board.size, treesideCellCount },
        reading: {
          ...counts,
          deepestReadingDepth: getTentsReadingDepth(
            deepestReading as TentsReading | null,
          ),
          // 調査の値は小数4桁に丸めてある。
          entryRatio: expect.closeTo(entryRatio, 3),
        },
      });
    },
  );

  test.each(ambiguousCases)(
    "答えが2つ以上ある盤面を、成り立たない問題とすること（%s）",
    (_, rows) => {
      const { board } = parseTentsSolvedLayout(rows);

      const analysis = analyzeTentsDifficulty({ board });

      expect(analysis).toEqual({ status: "invalid" });
    },
  );
});
