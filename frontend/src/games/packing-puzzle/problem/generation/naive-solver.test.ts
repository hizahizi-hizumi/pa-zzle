import {
  packingPuzzleTrialSpots,
  playPackingPuzzleByTrial,
} from "@/games/packing-puzzle/problem/generation/naive-solver";
import { createPackingPuzzleReadingBoard } from "@/games/packing-puzzle/problem/generation/reading-board";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";
import { createProblemSeededRandom } from "@/games/problem-seed";

const board = createPackingPuzzleReadingBoard(
  parsePackingPuzzleGrid(
    "A##BBB##/AAAAB#C#/DDDDBCC#/##DEEEC#/F#DEEGCC/FFFHIGGG/##FHIIIG/#HHHHIIG",
  ),
);

describe("playPackingPuzzleByTrial", () => {
  test.each(packingPuzzleTrialSpots)(
    "%s の選び方で、上限が十分あれば戻しながら解き切ること",
    (spot) => {
      const result = playPackingPuzzleByTrial(
        board,
        spot,
        createProblemSeededRandom("trial"),
        100_000,
      );

      expect(result.solved).toBe(true);
      expect(result.placeCount - result.returnCount).toBe(board.pieceCount);
    },
  );

  test("同じ乱数の列からは、同じ結果になること", () => {
    const [first, second] = [0, 1].map(() =>
      playPackingPuzzleByTrial(
        board,
        "random",
        createProblemSeededRandom("same"),
        500,
      ),
    );

    expect(second).toEqual(first);
  });

  test("上限を超えて置くなら、解けなかったことにすること", () => {
    const { solved } = playPackingPuzzleByTrial(
      board,
      "corner",
      createProblemSeededRandom("trial"),
      board.pieceCount - 1,
    );

    expect(solved).toBe(false);
  });
});
