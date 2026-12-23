import { difficultyLevels } from "@/games/difficulty";
import {
  attentivePackingPuzzleReaders,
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
    // 両方の見方を使う読み方は、片方だけを使う読み方で外せるものを全部外す。
    [
      "基準の読み方に、見比べて分かることを足した読み方",
      attentivePackingPuzzleReaders[2]!,
    ],
    [
      "先まで追う読み方に、見比べて分かることを足した読み方",
      attentivePackingPuzzleReaders[5]!,
    ],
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

describe("tracePackingPuzzleHumanSolve", () => {
  const shallowerCases = [
    [
      "どの置き場所も通るマスを使うと、2個先まで追う所を1個先で",
      "AAAABB/CDABBB/CDDBEE/CDDF#E/C#DF#E/###FFF",
      { standard: 2, unavoidableCells: 1, misfitGaps: 2 },
    ],
    [
      "1個分の空きの形を使うと、一本道を追う所を2個先で",
      "#AABBB#/AAACB##/ADCCC#E/DDCCEEE/D#FFFF#/##GG#FH/##GGIHH/IIIIIHH",
      { standard: 3, unavoidableCells: 3, misfitGaps: 2 },
    ],
  ] as const;

  test.each(shallowerCases)("%s決めること", (_, grid, expected) => {
    const board = createBoard(grid);
    const [unavoidableCells, misfitGaps] = attentivePackingPuzzleReaders;
    const readers = {
      standard: standardPackingPuzzleReader,
      unavoidableCells: unavoidableCells!,
      misfitGaps: misfitGaps!,
    };

    const depths = Object.entries(readers).map(([name, reader]) => [
      name,
      Math.max(
        ...tracePackingPuzzleHumanSolve(board, reader).steps.map(
          ({ depth }) => depth,
        ),
      ),
    ]);

    expect(Object.fromEntries(depths)).toEqual(expected);
  });
});
