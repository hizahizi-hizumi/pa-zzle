/** 最後の線が引き締まるのを見てから、仕上げを始める。 */
const CLEAR_START_MS = 320;
export const CLEAR_LINE_MS = 420;
const CLEAR_LINE_STAGGER_MS = 60;

export const CLEAR_HEM_MS = 520;
/** 最後の線の布が濃くなり切る少し前から、縁の目の間を縫い閉じ始める。 */
const CLEAR_HEM_OVERLAP_MS = 160;

/** その線の布を濃く仕上げ始める時刻。 */
export function getClearLineStartMs(line: number): number {
  return CLEAR_START_MS + line * CLEAR_LINE_STAGGER_MS;
}

/** 布の縁の目の間を縫い閉じ始める時刻。 */
export function getClearHemStartMs(lineCount: number): number {
  return (
    getClearLineStartMs(Math.max(0, lineCount - 1)) +
    CLEAR_LINE_MS -
    CLEAR_HEM_OVERLAP_MS
  );
}

/** 縁を縫い閉じて、1枚に仕上がる時刻。 */
export function getClearFinishMs(lineCount: number): number {
  return getClearHemStartMs(lineCount) + CLEAR_HEM_MS;
}
