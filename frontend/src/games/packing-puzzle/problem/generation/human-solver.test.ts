import { difficultyLevels } from "@/games/difficulty";
import {
  _private,
  attentivePackingPuzzleReaders,
  tracePackingPuzzleHumanSolve,
} from "@/games/packing-puzzle/problem/generation/human-solver";
import {
  createInitialReadingPosition,
  createPackingPuzzleReadingBoard,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";
import { listPackingPuzzlePoolEntries } from "@/games/packing-puzzle/problem/problem-pool";

const { createPackingPuzzleReader, standardPackingPuzzleReader } = _private;

function createBoard(grid: string) {
  return createPackingPuzzleReadingBoard(parsePackingPuzzleGrid(grid));
}

describe("createPackingPuzzleReader", () => {
  // 先まで追い、見比べて分かることを両方使う読み方は、ほかの読み方で外せる置き方を全部外す。
  const readerOptions = attentivePackingPuzzleReaders.at(-1)!;
  const boards = difficultyLevels.flatMap(({ id }) =>
    listPackingPuzzlePoolEntries(id)
      .slice(0, 6)
      .map(([grid]) => createBoard(grid)),
  );

  /** 答えの道筋のどの局面でも、残りのピースの答えの置き方を読む。 */
  function refuteAnswers(board: ReturnType<typeof createBoard>) {
    const reader = createPackingPuzzleReader(board, readerOptions);
    let position = createInitialReadingPosition(board);
    return tracePackingPuzzleHumanSolve(board).steps.flatMap(({ spots }) => {
      const remaining = board.answerPlacements.filter(
        (_, piece) => (position.remaining & (1 << piece)) !== 0,
      );
      const before = position;
      for (const { placement } of spots) {
        position = placeOnPosition(board, position, placement);
      }
      return remaining.map((answer) => reader.refute(before, answer, 4));
    });
  }

  test("最も多くの置き方を外す読み方でも、答えの置き方を行き詰まると読まないこと", () => {
    const refutations = boards.flatMap(refuteAnswers);

    const refuted = refutations.filter((refutation) => refutation !== null);

    expect(refutations.length).toBeGreaterThan(boards.length);
    expect(refuted).toEqual([]);
  });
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

  const readers = {
    standard: standardPackingPuzzleReader,
    unavoidableCells: attentivePackingPuzzleReaders[0]!,
    misfitGaps: attentivePackingPuzzleReaders[1]!,
  };

  test.each(shallowerCases)("%s決めること", (_, grid, expected) => {
    const depths = Object.entries(readers).map(([name, reader]) => [
      name,
      Math.max(
        ...tracePackingPuzzleHumanSolve(createBoard(grid), reader).steps.map(
          ({ depth }) => depth,
        ),
      ),
    ]);

    expect(Object.fromEntries(depths)).toEqual(expected);
  });
});
