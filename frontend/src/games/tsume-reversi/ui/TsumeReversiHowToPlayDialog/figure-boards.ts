import type { TsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

export type TsumeReversiHowToPlayExample = {
  initialBoard: TsumeReversiBoard;
  /** 始めに指すマス。 */
  hintCellIndex: number;
};

/** 横と斜めの白を、1手ではさむ例。 */
export const flipRuleExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "....../.BWW../...W../..B.../....../......",
  ),
  hintCellIndex: 10,
};

/** 黒を1つ置くと白が打ち返し、もう1つ置くと全部黒になる例。 */
export const replyRuleExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "....../....../....../...B../.WW.B./......",
  ),
  hintCellIndex: 31,
};

export const goalBoard = parseTsumeReversiBoard(
  "BBBBBB/BBBBBB/BBBBBB/BBBBBB/BBBBBB/BBBBBB",
);
