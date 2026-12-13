/** 空の試験管を1本ずつ試験管立てから抜いて片付ける間合いと、1本にかける時間。抜く音もこの間合いで鳴らす。 */
export const CLEAR_FINALE_PUT_AWAY_STAGGER_MS = 60;
export const CLEAR_FINALE_PUT_AWAY_DURATION_MS = 380;
export const CLEAR_FINALE_PUT_AWAY_EASING = "cubic-bezier(.4,0,.6,1)";

/**
 * 片付け終わる頃から、栓をした試験管の列を白い帯が端から順に撫でていく。撫で始めに試験管どうしが鳴り合う。
 * 本数が多くても列を撫で終える時間が延びないよう、撫で始めの間合いは列全体で `CLEAR_FINALE_GLEAM_SPREAD_MS` に収める。
 */
const CLEAR_FINALE_GLEAM_DELAY_MS = 300;
const CLEAR_FINALE_GLEAM_MAX_STAGGER_MS = 45;
const CLEAR_FINALE_GLEAM_SPREAD_MS = 360;
export const CLEAR_FINALE_GLEAM_DURATION_MS = 460;
export const CLEAR_FINALE_GLEAM_EASING = "cubic-bezier(.45,0,.3,1)";

export const CLEAR_FINALE_HOLD_MS = 600;

export const CLEAR_FINALE_REDUCED_MOTION_HOLD_MS = 1400;

function getClearFinalePutAwayEndMs(emptyCount: number): number {
  return emptyCount === 0
    ? 0
    : (emptyCount - 1) * CLEAR_FINALE_PUT_AWAY_STAGGER_MS +
        CLEAR_FINALE_PUT_AWAY_DURATION_MS;
}

const CLEAR_FINALE_GLEAM_OVERLAP_MS = 160;

export function getClearFinaleGleamStartMs(emptyCount: number): number {
  return Math.max(
    CLEAR_FINALE_GLEAM_DELAY_MS,
    getClearFinalePutAwayEndMs(emptyCount) - CLEAR_FINALE_GLEAM_OVERLAP_MS,
  );
}

export function getClearFinaleGleamStaggerMs(sealedCount: number): number {
  return sealedCount <= 1
    ? 0
    : Math.min(
        CLEAR_FINALE_GLEAM_MAX_STAGGER_MS,
        CLEAR_FINALE_GLEAM_SPREAD_MS / (sealedCount - 1),
      );
}

function getClearFinaleDurationMs(
  emptyCount: number,
  sealedCount: number,
): number {
  return (
    getClearFinaleGleamStartMs(emptyCount) +
    getClearFinaleGleamStaggerMs(sealedCount) * Math.max(0, sealedCount - 1) +
    CLEAR_FINALE_GLEAM_DURATION_MS +
    CLEAR_FINALE_HOLD_MS
  );
}

export const _private = { getClearFinaleDurationMs };
