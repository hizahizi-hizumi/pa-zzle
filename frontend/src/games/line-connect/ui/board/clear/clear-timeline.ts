export const CLEAR_LINE_MS = 560;
const CLEAR_LINE_STAGGER_MS = 90;

/** その線を刺し埋め始める時刻。 */
export function getClearLineStartMs(line: number): number {
  return line * CLEAR_LINE_STAGGER_MS;
}

/** 全部の線を刺し埋め、ボタンがそろって弾む時刻。 */
export function getClearFinishMs(lineCount: number): number {
  return getClearLineStartMs(Math.max(0, lineCount - 1)) + CLEAR_LINE_MS;
}
