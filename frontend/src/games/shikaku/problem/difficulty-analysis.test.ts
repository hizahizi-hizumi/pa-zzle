import { analyzeShikakuDifficulty } from "@/games/shikaku/problem/difficulty-analysis";
import researchCases from "@/games/shikaku/problem/generation/research-difficulty-cases.json";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";
import { isShikakuSolved } from "@/games/shikaku/puzzle/rules";

describe("analyzeShikakuDifficulty", () => {
  const cases = researchCases.cases.map(
    ({ source, board, exactNodeCount, features }) =>
      [
        source,
        { board: parseShikakuBoard(board.split("/")) },
        {
          exactNodeCount,
          ...Object.fromEntries(
            Object.entries(features).map(([key, value]) => [
              key,
              typeof value === "number" ? expect.closeTo(value, 5) : value,
            ]),
          ),
        },
      ] as const,
  );

  test.each(cases)(
    "調査と同じ特徴・一意性の探索の局面の数と、判定を通る答えになること（%s）",
    (_, problem, expected) => {
      const analysis = analyzeShikakuDifficulty(problem);

      expect(
        analysis.status === "analyzed" && {
          ...analysis.scale,
          ...analysis.shape,
          ...analysis.reading,
          isSolved: isShikakuSolved(problem.board, analysis.solution),
        },
      ).toMatchObject({ ...expected, isSolved: true });
    },
  );

  const invalidCases = [
    ["答えが2つある盤面", ["2.", ".2"]],
    ["切り分けられない盤面", ["3.", ".."]],
  ] as const;

  test.each(invalidCases)("%s を成り立たない盤面とすること", (_, rows) => {
    const analysis = analyzeShikakuDifficulty({
      board: parseShikakuBoard(rows),
    });

    expect(analysis).toEqual({ status: "invalid" });
  });
});
