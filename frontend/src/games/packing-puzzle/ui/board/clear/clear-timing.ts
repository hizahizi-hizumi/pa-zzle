import type { ClearHoldDurations } from "@/components/clear-hold";

/** クリアしてから、光が全部のピースに届くまで。クリアの音はこの時刻に鳴らす。 */
export const CLEAR_CHIME_OFFSET_MS = 800;
export const packingPuzzleClearHold = {
  animationMs: 1_900,
  reducedMotionMs: 900,
} as const satisfies ClearHoldDurations;
