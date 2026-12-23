import { difficultyLevels } from "@/games/difficulty";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";
import { listPackingPuzzlePoolEntries } from "@/games/packing-puzzle/problem/problem-pool";
import { cookieDoughs } from "@/games/packing-puzzle/ui/packing-puzzle-colors";

describe("cookieDoughs", () => {
  const looks = new Set(
    cookieDoughs.map(({ face, mixIn }) => `${face}/${mixIn?.type}`),
  );

  test("問題集のどの問題でも、ピースの見た目が重ならないだけの種類があること", () => {
    const pieceCounts = difficultyLevels.flatMap(({ id }) =>
      listPackingPuzzlePoolEntries(id).map(
        ([grid]) => parsePackingPuzzleGrid(grid).pieces.length,
      ),
    );

    expect(looks.size).toBeGreaterThanOrEqual(Math.max(...pieceCounts));
  });

  test("同じ見た目を2度並べないこと", () => {
    expect(looks.size).toBe(cookieDoughs.length);
  });
});
