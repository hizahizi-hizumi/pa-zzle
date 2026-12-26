import { TILE_SLIDE_DURATION_MS } from "@/games/slide-puzzle/ui/board/slide-motion";

/** 最後のタイルが収まってからなぞり始める。盤面とクリア音の時間を揃えるため、両方から同じ値を使う。 */
export const RING_TRACE_START_DELAY_MS = TILE_SLIDE_DURATION_MS;
const RING_TRACE_DURATION_MS = 760;
export const RING_CLOSED_DELAY_MS =
  RING_TRACE_START_DELAY_MS + RING_TRACE_DURATION_MS;
const SHEET_JOIN_DURATION_MS = 260;

export const RING_CLOSED_HOLD_MS = 480;
export const REDUCED_MOTION_RING_CLOSED_HOLD_MS = 900;

// 円周を 1 とした長さ。ちょうど 1 にすると、閉じた継ぎ目に細い隙間が残る。
export const RING_TRACE_DASH_LENGTH = 1.01;

export const ringTraceKeyframes: Keyframe[] = [
  { strokeDashoffset: RING_TRACE_DASH_LENGTH },
  { strokeDashoffset: 0 },
];

export const ringTraceTiming: KeyframeAnimationOptions = {
  duration: RING_TRACE_DURATION_MS,
  delay: RING_TRACE_START_DELAY_MS,
  easing: "cubic-bezier(0.45, 0.05, 0.4, 1)",
  fill: "backwards",
};

export const sheetJoinKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

export const sheetJoinTiming: KeyframeAnimationOptions = {
  duration: SHEET_JOIN_DURATION_MS,
  delay: RING_CLOSED_DELAY_MS,
  easing: "ease-out",
  fill: "backwards",
};
