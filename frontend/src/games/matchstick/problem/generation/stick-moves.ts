import {
  countMissingMatchsticks,
  listPlacedMatchsticks,
  type MatchstickBoard,
  type MatchstickCell,
  matchstickDigitSlots,
  matchstickOperatorSlots,
  settleMatchsticks,
} from "@/games/matchstick/puzzle/board";

/** 字の番号と、棒の場所のビット。 */
type StickBit = { cellIndex: number; bit: number };

/** `count` 個を選ぶ組。並びの違いは数えない。 */
function listChoices<T>(values: readonly T[], count: number): T[][] {
  return count === 0
    ? [[]]
    : values.flatMap((value, index) =>
        listChoices(values.slice(index + 1), count - 1).map((rest) => [
          value,
          ...rest,
        ]),
      );
}

function countSlots({ kind }: MatchstickCell): number {
  return (kind === "digit" ? matchstickDigitSlots : matchstickOperatorSlots)
    .length;
}

/** 棒が入る場所の全部を、棒のある所と無い所に分ける。 */
function splitStickBits(board: MatchstickBoard): {
  filled: StickBit[];
  empty: StickBit[];
} {
  const all = board.flatMap((cell, cellIndex) =>
    Array.from({ length: countSlots(cell) }, (_, slot) => ({
      cellIndex,
      bit: 1 << slot,
    })),
  );
  return {
    filled: all.filter(
      ({ cellIndex, bit }) => (board[cellIndex]!.sticks & bit) !== 0,
    ),
    empty: all.filter(
      ({ cellIndex, bit }) => (board[cellIndex]!.sticks & bit) === 0,
    ),
  };
}

type ReadCell = { text: string; removed: number; added: number };

/** その字に残りうる棒の並びごとの、読み方と、始めの字から動いた棒の数。読めない並びは `null`。 */
function readEveryCellState(
  cell: MatchstickCell,
  readCell: (cell: MatchstickCell) => string | null,
): (ReadCell | null)[] {
  return Array.from({ length: 1 << countSlots(cell) }, (_, sticks) => {
    const [settled] = settleMatchsticks([{ ...cell, sticks }]) as [
      MatchstickCell,
    ];
    const text = readCell(settled);
    return text === null
      ? null
      : {
          text,
          removed: countMissingMatchsticks([cell], [settled]),
          added: countMissingMatchsticks([settled], [cell]),
        };
  });
}

/**
 * 取る棒と足す場所の組を全部試し、どの字も読めた並びを、動いた棒の数ごとに集める。
 * 字の変わり方の組から並べる `listReadableMatchstickEquations` の結果を、別の数え方で確かめるために使う。
 */
export function listTextsByMovingSticks(
  startBoard: MatchstickBoard,
  moveLimit: number,
  readCell: (cell: MatchstickCell) => string | null,
): Set<string>[] {
  const states = startBoard.map((cell) => readEveryCellState(cell, readCell));
  const { filled, empty } = splitStickBits(startBoard);
  const textsByMovedCount = Array.from(
    { length: moveLimit },
    () => new Set<string>(),
  );

  function readMovedBoard(moved: readonly StickBit[]): void {
    const sticks = startBoard.map((cell) => cell.sticks);
    for (const { cellIndex, bit } of moved) {
      sticks[cellIndex]! ^= bit;
    }
    const cells = sticks.flatMap((value, index) => states[index]![value] ?? []);
    if (cells.length < startBoard.length) {
      return;
    }
    const removed = cells.reduce((sum, cell) => sum + cell.removed, 0);
    const added = cells.reduce((sum, cell) => sum + cell.added, 0);
    // 「−」の横棒を隣の横の場所へずらしただけなら、動いていないと数えるので、動かした本数より少なくなる。
    if (removed === added && removed > 0) {
      textsByMovedCount[removed - 1]!.add(
        cells.map(({ text }) => text).join(""),
      );
    }
  }

  for (let moveCount = 1; moveCount <= moveLimit; moveCount += 1) {
    const additions = listChoices(empty, moveCount);
    for (const removal of listChoices(filled, moveCount)) {
      for (const addition of additions) {
        readMovedBoard([...removal, ...addition]);
      }
    }
  }
  return textsByMovedCount;
}

/** 読めるかを考えずに、ちょうど `moveCount` 本を別の場所へ動かす置き方の数。 */
export function countStickPlacements(
  board: MatchstickBoard,
  moveCount: number,
): number {
  const filledCount = listPlacedMatchsticks(board).length;
  const emptyCount =
    board.reduce((sum, cell) => sum + countSlots(cell), 0) - filledCount;
  function countChoices(size: number): number {
    return Array.from({ length: moveCount }).reduce<number>(
      (product, _, index) => (product * (size - index)) / (index + 1),
      1,
    );
  }
  return countChoices(filledCount) * countChoices(emptyCount);
}
