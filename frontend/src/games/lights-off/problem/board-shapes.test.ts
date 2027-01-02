import { listLightsOffNonSquareBoards } from "@/games/lights-off/problem/board-shapes";
import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import { listOrientations } from "@/games/lights-off/problem/generation/symmetry";

describe("listLightsOffNonSquareBoards", () => {
  test.each(["4", "5"] as const)(
    "レベル %s の形が全部、回しても裏返しても同じ形になること",
    (difficulty) => {
      const boards = listLightsOffNonSquareBoards(difficulty);

      expect(boards.length).toBeGreaterThan(0);
      for (const { size, holeCellIndices } of boards) {
        const holes = toCellSet(holeCellIndices);
        expect(new Set(listOrientations(size, holes))).toEqual(
          new Set([holes]),
        );
      }
    },
  );
});
