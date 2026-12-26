import { LINE_CONNECT_CONNECTED_MS } from "@/games/line-connect/ui/board/animate-notice";

export const CLEAR_LINE_MS = 420;
const CLEAR_LINE_STAGGER_MS = 120;

/** その線を完成した姿へ替え始める時刻。最後につないだ線の太さが跳ばないよう、つながった動きが終わってから始める。 */
export function getClearLineStartMs(line: number): number {
  return LINE_CONNECT_CONNECTED_MS + line * CLEAR_LINE_STAGGER_MS;
}

/** 全部の線が完成した姿になり、丸をそろって弾ませる時刻。 */
export function getClearFinishMs(lineCount: number): number {
  return getClearLineStartMs(Math.max(0, lineCount - 1)) + CLEAR_LINE_MS;
}
