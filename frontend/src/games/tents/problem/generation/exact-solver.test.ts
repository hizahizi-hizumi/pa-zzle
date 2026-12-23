import { countTentsSolutions } from "@/games/tents/problem/generation/exact-solver";
import { createTentsReadingBoard } from "@/games/tents/problem/generation/reading-board";
import researchCases from "@/games/tents/problem/generation/research-difficulty-cases.json";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";

describe("countTentsSolutions", () => {
  test.each(researchCases.cases)(
    "調査の数え上げと同じ答えの数と局面の数になること（$source）",
    ({ rows, solutionCount, nodeCount }) => {
      const { board } = parseTentsSolvedLayout(rows);

      const result = countTentsSolutions(createTentsReadingBoard(board));

      expect(result).toEqual({ solutionCount, nodeCount });
    },
  );

  test("数字を満たせない盤面を、答えが無いとすること", () => {
    const { board } = parseTentsSolvedLayout(["TA.", "...", "AT."]);

    const { solutionCount } = countTentsSolutions(
      createTentsReadingBoard({ ...board, rowTentCounts: [0, 1, 1] }),
    );

    expect(solutionCount).toBe(0);
  });
});
