import { estimatePackingPuzzleMistakes } from "@/games/packing-puzzle/problem/generation/mistake-estimate";
import { createPackingPuzzleReadingBoard } from "@/games/packing-puzzle/problem/generation/reading-board";
import readingCases from "@/games/packing-puzzle/problem/generation/reading-cases.json";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";

function estimate(grid: string, positionLimit?: number): number | null {
  return estimatePackingPuzzleMistakes(
    createPackingPuzzleReadingBoard(parsePackingPuzzleGrid(grid)),
    positionLimit,
  );
}

describe("estimatePackingPuzzleMistakes", () => {
  test("固定した値と、誤りの期待値が一致すること", () => {
    const counts = readingCases.cases.map(({ grid }) => estimate(grid));

    expect(counts).toEqual(
      readingCases.cases.map(
        ({ expectedMistakeCount }) => expectedMistakeCount,
      ),
    );
  });

  test("調べる局面の上限を超えたら、途中までの値ではなく null を返すこと", () => {
    const { grid } = readingCases.cases.find(
      ({ expectedMistakeCount }) => expectedMistakeCount > 1,
    )!;

    const expectedMistakeCount = estimate(grid, 1);

    expect(expectedMistakeCount).toBeNull();
  });
});
