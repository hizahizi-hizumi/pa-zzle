import {
  getTsumeReversiStone,
  TSUME_REVERSI_BOARD_SIZE,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import { createTsumeReversiCellSet } from "@/games/tsume-reversi/puzzle/cell-set";

const rowSeparator = "/";
const emptyNotation = ".";
const stoneNotations = {
  black: "B",
  white: "W",
} as const satisfies Record<TsumeReversiSide, string>;

const boardPattern = new RegExp(
  `^[BW.]{${TSUME_REVERSI_BOARD_SIZE}}(?:/[BW.]{${TSUME_REVERSI_BOARD_SIZE}}){${TSUME_REVERSI_BOARD_SIZE - 1}}$`,
);

export function isTsumeReversiBoardNotation(notation: string): boolean {
  return boardPattern.test(notation);
}

/** 上の行から `/` でつないだ文字列を読む。`B` は黒、`W` は白、`.` は空き。 */
export function parseTsumeReversiBoard(notation: string): TsumeReversiBoard {
  if (!isTsumeReversiBoardNotation(notation)) {
    throw new RangeError(`Invalid Tsume Reversi board: ${notation}`);
  }
  const cells = Array.from(notation.replaceAll(rowSeparator, ""));

  function readStones(side: TsumeReversiSide) {
    return createTsumeReversiCellSet(
      cells.flatMap((cell, cellIndex) =>
        cell === stoneNotations[side] ? [cellIndex] : [],
      ),
    );
  }

  return { black: readStones("black"), white: readStones("white") };
}

/** `parseTsumeReversiBoard` で読み戻せる文字列。 */
export function formatTsumeReversiBoard(board: TsumeReversiBoard): string {
  return Array.from({ length: TSUME_REVERSI_BOARD_SIZE }, (_, row) =>
    Array.from({ length: TSUME_REVERSI_BOARD_SIZE }, (_, column) => {
      const stone = getTsumeReversiStone(
        board,
        row * TSUME_REVERSI_BOARD_SIZE + column,
      );
      return stone === null ? emptyNotation : stoneNotations[stone];
    }).join(""),
  ).join(rowSeparator);
}
