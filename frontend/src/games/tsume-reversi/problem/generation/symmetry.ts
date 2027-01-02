import {
  getTsumeReversiCellPosition,
  TSUME_REVERSI_BOARD_SIZE,
  TSUME_REVERSI_CELL_COUNT,
  type TsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board";
import {
  countTsumeReversiCells,
  createTsumeReversiCellSet,
  listTsumeReversiCells,
  type TsumeReversiCellSet,
} from "@/games/tsume-reversi/puzzle/cell-set";

const last = TSUME_REVERSI_BOARD_SIZE - 1;

/** 盤の回転・裏返しの8通り。1つ目は動かさない。 */
const transforms: readonly ((
  row: number,
  column: number,
) => readonly [number, number])[] = [
  (row, column) => [row, column],
  (row, column) => [column, last - row],
  (row, column) => [last - row, last - column],
  (row, column) => [last - column, row],
  (row, column) => [row, last - column],
  (row, column) => [last - row, column],
  (row, column) => [column, row],
  (row, column) => [last - column, last - row],
];

/** 向きごとの、マスの番号から移った先のマスへの表。 */
const movedCells = transforms.map((transform) =>
  Array.from({ length: TSUME_REVERSI_CELL_COUNT }, (_, cellIndex) => {
    const position = getTsumeReversiCellPosition(cellIndex);
    const [row, column] = transform(position.row, position.column);
    return row * TSUME_REVERSI_BOARD_SIZE + column;
  }),
);

/** 回転・裏返した8通り。1つ目は `board` のまま。 */
export function listTsumeReversiOrientations({
  black,
  white,
}: TsumeReversiBoard): TsumeReversiBoard[] {
  function move(cells: TsumeReversiCellSet, moved: readonly number[]) {
    return createTsumeReversiCellSet(
      listTsumeReversiCells(cells).map((cellIndex) => moved[cellIndex]!),
    );
  }

  return movedCells.map((moved) => ({
    black: move(black, moved),
    white: move(white, moved),
  }));
}

function countDifferingCells(
  left: TsumeReversiBoard,
  right: TsumeReversiBoard,
): number {
  return countTsumeReversiCells({
    upper:
      (left.black.upper ^ right.black.upper) |
      (left.white.upper ^ right.white.upper),
    lower:
      (left.black.lower ^ right.black.lower) |
      (left.white.lower ^ right.white.lower),
  });
}

/** 回転・裏返しで重ねたときに、黒・白・空きが違うマスが、いちばん少ない向きでの数。 */
export function measureTsumeReversiDifference(
  board: TsumeReversiBoard,
  otherOrientations: readonly TsumeReversiBoard[],
): number {
  return Math.min(
    ...otherOrientations.map((other) => countDifferingCells(board, other)),
  );
}
