import { countPackingPuzzleSolutions } from "@/games/packing-puzzle/problem/generation/exact-solver";
import { createPackingPuzzleReadingBoard } from "@/games/packing-puzzle/problem/generation/reading-board";
import researchCases from "@/games/packing-puzzle/problem/generation/research-difficulty-cases.json";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";

function countSolutions(grid: string) {
  return countPackingPuzzleSolutions(
    createPackingPuzzleReadingBoard(parsePackingPuzzleGrid(grid)),
  );
}

describe("countPackingPuzzleSolutions", () => {
  // 調べた局面の数は、探索を打ち切って候補を退けるかを決めるので、調査と同じにする。
  test("調査の期待値と、答えの数と調べた局面の数が一致すること", () => {
    const cases = researchCases.cases.flatMap(({ grid, solutionNodeCount }) =>
      grid === undefined ? [] : [{ grid, solutionNodeCount }],
    );

    const counts = cases.map(({ grid }) => countSolutions(grid));

    expect(counts).toEqual(
      cases.map(({ solutionNodeCount }) => ({
        solutionCount: 1,
        nodeCount: solutionNodeCount,
        exceededNodeLimit: false,
      })),
    );
  });

  test("回すと重なる枠では、答えも回せるので、2つ目の答えを見つけること", () => {
    const { solutionCount } = countSolutions("AAAA/BBBC/BBBC/CCCC");

    expect(solutionCount).toBe(2);
  });
});
