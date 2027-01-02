import { CLEAR_LEAD_MS, CLEAR_SPREAD_END_MS } from "@/games/play-motion";

/** 盤面とクリア音の時間を揃えるため、両方から同じ値を使う。 */
export const RING_TRACE_START_DELAY_MS = CLEAR_LEAD_MS;
export const RING_CLOSED_DELAY_MS = CLEAR_SPREAD_END_MS;

/** 最後のタイルは必ず右下の空きの隣へ入るので、空きから広げる。角から反対の角までは、1辺の √2 倍。 */
export const sheetJoinKeyframes: Keyframe[] = [
  { clipPath: "circle(0% at 100% 100%)" },
  { clipPath: "circle(142% at 100% 100%)" },
];

export const sheetJoinTiming: KeyframeAnimationOptions = {
  duration: RING_CLOSED_DELAY_MS - RING_TRACE_START_DELAY_MS,
  delay: RING_TRACE_START_DELAY_MS,
  easing: "ease-in-out",
  fill: "backwards",
};
