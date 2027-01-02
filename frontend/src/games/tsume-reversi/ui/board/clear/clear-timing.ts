import {
  getTsumeReversiCellPosition,
  TSUME_REVERSI_BOARD_SIZE,
} from "@/games/tsume-reversi/puzzle/board";
import type { TsumeReversiMove } from "@/games/tsume-reversi/puzzle/rules";
import { getTsumeReversiFlipsDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";

/** 最後の石が裏返り終えて、全部黒になった盤を見せるまで。 */
const ALL_BLACK_HOLD_MS = 200;
/** 動きが隣のマスへ移るまで。 */
export const CLEAR_WAVE_STEP_MS = 70;
/** 黒から白、白から黒へ、1回転して戻るまで。 */
export const CLEAR_TURN_MS = 420;

/** 全部黒にした手を打ってから、石が回り始めるまで。 */
export function getTsumeReversiClearStartMs(move: TsumeReversiMove): number {
  return getTsumeReversiFlipsDurationMs(move) + ALL_BLACK_HOLD_MS;
}

/** 置いた石から、いちばん遠い盤の端までの歩数。 */
export function getTsumeReversiFarthestStepCount(cellIndex: number): number {
  const { row, column } = getTsumeReversiCellPosition(cellIndex);
  const lastLine = TSUME_REVERSI_BOARD_SIZE - 1;
  return Math.max(row, lastLine - row, column, lastLine - column);
}
