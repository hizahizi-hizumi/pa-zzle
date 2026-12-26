import { TUBE_SLOT_COUNT } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

/** 抜く動きと抜く音の間合いを揃えるため、音もこの時刻を使う。 */
export const CLEAR_FINALE_PUT_AWAY_STAGGER_MS = 60;
export const CLEAR_FINALE_PUT_AWAY_DURATION_MS = 380;
export const CLEAR_FINALE_PUT_AWAY_EASING = "cubic-bezier(.4,0,.6,1)";

/** 動きと音を同期し、本数が増えても列全体を撫で終える時間を延ばさない。 */
const CLEAR_FINALE_MARK_WAVE_DELAY_MS = 300;
const CLEAR_FINALE_MARK_WAVE_MAX_STAGGER_MS = 45;
const CLEAR_FINALE_MARK_WAVE_SPREAD_MS = 360;
/** 1本の試験管の、いちばん下の印から上の印までが弾み終える長さ。 */
const CLEAR_FINALE_MARK_WAVE_DURATION_MS = 460;
export const CLEAR_FINALE_MARK_WAVE_SLOT_STAGGER_MS = 45;
export const CLEAR_FINALE_MARK_BOUNCE_DURATION_MS =
  CLEAR_FINALE_MARK_WAVE_DURATION_MS -
  CLEAR_FINALE_MARK_WAVE_SLOT_STAGGER_MS * (TUBE_SLOT_COUNT - 1);
export const CLEAR_FINALE_MARK_BOUNCE_EASING = "ease-in-out";

export const CLEAR_FINALE_HOLD_MS = 600;

export const CLEAR_FINALE_REDUCED_MOTION_HOLD_MS = 1400;

function getClearFinalePutAwayEndMs(emptyCount: number): number {
  return emptyCount === 0
    ? 0
    : (emptyCount - 1) * CLEAR_FINALE_PUT_AWAY_STAGGER_MS +
        CLEAR_FINALE_PUT_AWAY_DURATION_MS;
}

const CLEAR_FINALE_MARK_WAVE_OVERLAP_MS = 160;

export function getClearFinaleMarkWaveStartMs(emptyCount: number): number {
  return Math.max(
    CLEAR_FINALE_MARK_WAVE_DELAY_MS,
    getClearFinalePutAwayEndMs(emptyCount) - CLEAR_FINALE_MARK_WAVE_OVERLAP_MS,
  );
}

export function getClearFinaleMarkWaveStaggerMs(sealedCount: number): number {
  return sealedCount <= 1
    ? 0
    : Math.min(
        CLEAR_FINALE_MARK_WAVE_MAX_STAGGER_MS,
        CLEAR_FINALE_MARK_WAVE_SPREAD_MS / (sealedCount - 1),
      );
}

function getClearFinaleDurationMs(
  emptyCount: number,
  sealedCount: number,
): number {
  return (
    getClearFinaleMarkWaveStartMs(emptyCount) +
    getClearFinaleMarkWaveStaggerMs(sealedCount) *
      Math.max(0, sealedCount - 1) +
    CLEAR_FINALE_MARK_WAVE_DURATION_MS +
    CLEAR_FINALE_HOLD_MS
  );
}

export const _private = { getClearFinaleDurationMs };
