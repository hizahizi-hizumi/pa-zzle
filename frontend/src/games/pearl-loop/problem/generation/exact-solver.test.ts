import { countPearlLoopSolutions } from "@/games/pearl-loop/problem/generation/exact-solver";
import researchCases from "@/games/pearl-loop/problem/generation/research-supply-cases.json";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";

describe("countPearlLoopSolutions", () => {
  test.each(researchCases.counts)(
    "調査コードと同じ答えの数になること（$rows）",
    ({ rows, count }) => {
      const solutionCount = countPearlLoopSolutions(parsePearlLoopBoard(rows));

      expect(solutionCount).toBe(count);
    },
  );

  test.each([
    ["4×4", 4, 4, 213],
    ["5×4", 5, 4, 1_049],
    ["5×5", 5, 5, 9_349],
  ])(
    "真珠の無い %s の盤面で、輪を全部数えること",
    (_, columns, rows, expected) => {
      const board = {
        columns,
        rows,
        pearls: new Array<null>(columns * rows).fill(null),
      };

      const loopCount = countPearlLoopSolutions(
        board,
        Number.POSITIVE_INFINITY,
      );

      expect(loopCount).toBe(expected);
    },
  );
});
