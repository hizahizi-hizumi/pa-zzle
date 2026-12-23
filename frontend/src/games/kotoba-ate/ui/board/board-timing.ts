import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

export const FLAP_TYPED_TURN_MS = 120;
export const FLAP_MARKED_TURN_MS = 240;

const REVEAL_STEP_MS = 115;

export function getRevealStartMs(kanaIndex: number): number {
  return kanaIndex * REVEAL_STEP_MS;
}

// 上半分が落ちて、下から色の付いた板が見えきる時。
export function getRevealShownMs(kanaIndex: number): number {
  return getRevealStartMs(kanaIndex) + FLAP_MARKED_TURN_MS / 2;
}

export const REVEAL_DURATION_MS =
  getRevealStartMs(KOTOBA_ATE_WORD_LENGTH - 1) + FLAP_MARKED_TURN_MS;

const SETTLE_PAUSE_MS = 120;

export const REVEAL_SETTLED_MS = REVEAL_DURATION_MS + SETTLE_PAUSE_MS;

export const CLEAR_HOP_STEP_MS = 80;
export const CLEAR_HOP_MS = 280;
export const CLEAR_HOP_PEAK_OFFSET = 0.4;
export const CLEAR_SPELLING_START_MS =
  KOTOBA_ATE_WORD_LENGTH * CLEAR_HOP_STEP_MS;
export const CLEAR_SPELLING_TURN_MS = 260;
export const CLEAR_SPELLING_READ_MS = 1_100;

export const REJECTION_EMPTY_LIFT_MS = 480;
export const REJECTION_LIFT_MS = 360;
