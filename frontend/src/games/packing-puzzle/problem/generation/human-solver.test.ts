import { difficultyLevels } from "@/games/difficulty";
import {
  createPackingPuzzleReader,
  keenPackingPuzzleReader,
  standardPackingPuzzleReader,
  tracePackingPuzzleHumanSolve,
} from "@/games/packing-puzzle/problem/generation/human-solver";
import {
  createInitialReadingPosition,
  createPackingPuzzleReadingBoard,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";
import { listPackingPuzzlePoolEntries } from "@/games/packing-puzzle/problem/problem-pool";

function createBoard(grid: string) {
  return createPackingPuzzleReadingBoard(parsePackingPuzzleGrid(grid));
}

describe("createPackingPuzzleReader", () => {
  const readers = [
    ["基準の読み方", standardPackingPuzzleReader],
    ["見落とさずに先まで追う読み方", keenPackingPuzzleReader],
  ] as const;

  test.each(readers)(
    "%sで、答えの道筋のどの局面でも、答えの置き方を行き詰まると読まないこと",
    (_, readerOptions) => {
      const grids = difficultyLevels.flatMap(({ id }) =>
        listPackingPuzzlePoolEntries(id)
          .slice(0, 6)
          .map(([grid]) => grid),
      );

      const refutations = grids.flatMap((grid) => {
        const board = createBoard(grid);
        const reader = createPackingPuzzleReader(board, readerOptions);
        let position = createInitialReadingPosition(board);
        return tracePackingPuzzleHumanSolve(board).steps.flatMap(
          ({ spots }) => {
            const remaining = board.answerPlacements.filter(
              (_, piece) => (position.remaining & (1 << piece)) !== 0,
            );
            const before = position;
            for (const { placement } of spots) {
              position = placeOnPosition(board, position, placement);
            }
            return remaining.map((answer) => reader.refute(before, answer, 4));
          },
        );
      });

      expect(refutations.length).toBeGreaterThan(grids.length);
      expect(refutations.filter((refutation) => refutation !== null)).toEqual(
        [],
      );
    },
  );
});
