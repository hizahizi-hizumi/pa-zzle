import type { TsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  applyTsumeReversiMove,
  canTsumeReversiSideMove,
  findTsumeReversiMove,
} from "@/games/tsume-reversi/puzzle/rules";

/** 例の下に添える言葉と、マスに付ける ✓ / ✕ が答えること。 */
export type TsumeReversiExampleTopic =
  /** そのマスに黒を置けるか。 */
  | "placeable"
  /** そのマスに黒を置くと、白が休みになるか。 */
  | "white-passes"
  /** 盤面が完成したか、もう完成できないか。 */
  | "completion"
  /** 白が休みになったか。 */
  | "pass";

export type TsumeReversiHowToPlayExample = {
  initialBoard: TsumeReversiBoard;
  /** 指していくマス。指したとおりに置いている間だけ、次のマスを指す。 */
  hintCellIndices: readonly number[];
  topic?: TsumeReversiExampleTopic;
  /** ✓ / ✕ を付けるマス。 */
  markedCellIndices?: readonly number[];
  /** 本番と同じ、次に打つ石を、盤の上に見せるか。 */
  turnShown?: boolean;
};

/** 横と斜めの白を、1手ではさむ例。 */
export const flipRuleExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "....../.BWW../...W../..B.../....../......",
  ),
  hintCellIndices: [10],
  topic: "placeable",
  markedCellIndices: [10, 21],
};

/** 空きマスを残して完成する例。 */
export const completionRuleExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "BBBBBB/BBBBB./BBBBBB/BBBBB./BBBBWW/.BBB.B",
  ),
  hintCellIndices: [23],
  topic: "completion",
};

/** 黒を1つ置くと白が打ち返し、もう1つ置くと全部黒になる例。 */
export const replyRuleExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "....../....../....../...B../.WW.B./......",
  ),
  hintCellIndices: [31, 24],
  turnShown: true,
};

/** 黒を置くと白の打てるマスが無くなり、黒を続けて置く例。 */
export const passRuleExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "BBW.../....../....../....../....../BBW...",
  ),
  hintCellIndices: [3, 33],
  topic: "pass",
  turnShown: true,
};

/** 多く変わるマスに置くと白に打ち返され、少なく変わるマスに置くと白が休みになる例。 */
export const choiceExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "....../BBWWW./W...../....../....../......",
  ),
  hintCellIndices: [18, 11],
  topic: "white-passes",
  markedCellIndices: [11, 18],
  turnShown: true,
};

/** 黒を置くと、白に角を取られる例。 */
export const cornerExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "..WBW./....../....../....../....../......",
  ),
  hintCellIndices: [1],
  topic: "completion",
  turnShown: true,
};

/** 対局の始めの形。 */
export const placementOperationExample: TsumeReversiHowToPlayExample = {
  initialBoard: parseTsumeReversiBoard(
    "....../....../..WB../..BW../....../......",
  ),
  hintCellIndices: [13],
  turnShown: true,
};

/** 白が残ったまま、黒も白も打てない盤。 */
export const stuckFigureBoard = parseTsumeReversiBoard(
  "BBBBBB/BBBBBB/BBBBBB/BBBBBW/BBBBBW/BBBB.W",
);

/** そのマスに黒を置けるか。 */
export function canPlaceTsumeReversiExampleStone(
  board: TsumeReversiBoard,
  cellIndex: number,
): boolean {
  return findTsumeReversiMove(board, "black", cellIndex) !== null;
}

/** 置けるマスに黒を置くと、白の打てるマスが無くなるか。 */
export function makesTsumeReversiWhitePass(
  board: TsumeReversiBoard,
  cellIndex: number,
): boolean {
  const move = findTsumeReversiMove(board, "black", cellIndex);
  return (
    move !== null &&
    !canTsumeReversiSideMove(
      applyTsumeReversiMove(board, "black", move),
      "white",
    )
  );
}

/** ゴールまで黒を置いていくマス。間の白の手は、本番と同じに決まる。 */
export const goalStart = {
  board: parseTsumeReversiBoard("BWWB../BBBWW./BBBBWW/BBBBW./BBBBBW/BBBBBB"),
  blackCellIndices: [23, 11, 5],
} as const;
