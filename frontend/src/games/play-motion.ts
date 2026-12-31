/** 盤の上の物が、隣など近い所へ移って止まるまで。 */
export const MOVE_MS = 340;
const MOVE_FAR_MAX_MS = 640;
const MOVE_FAR_MS_PER_PX = 0.9;

/** 盤の上の物が、`distancePx` 離れた所へ移って止まるまで。遠いほど長くし、大きく運ぶ物を急がせない。 */
export function getMoveMs(distancePx: number): number {
  return Math.min(
    MOVE_FAR_MAX_MS,
    Math.max(MOVE_MS, 300 + distancePx * MOVE_FAR_MS_PER_PX),
  );
}
/** 手に取った物が持ち上がるまで。 */
export const LIFT_MS = 160;

/** 最後の1手が盤に落ち着いてから、完成の演出を始めるまで。 */
export const CLEAR_LEAD_MS = 320;
/** 完成した盤が、答えだけの姿へ変わるまで。盤全体が1回だけ、同時に変わる。 */
export const CLEAR_CHANGE_MS = 700;
/** 最後の1手を打ってから、盤が変わり終わるまで。 */
export const CLEAR_CHANGE_END_MS = CLEAR_LEAD_MS + CLEAR_CHANGE_MS;
/** 完成の演出の最後の動きが終わってから、結果へ進むまで。完成した盤を、止めたまま見せる。 */
export const CLEAR_HOLD_MS = 600;
/** 動きを減らす設定で、完成した盤面を見せてから、結果へ進むまで。 */
export const REDUCED_MOTION_CLEAR_HOLD_MS = 900;

const CLEAR_CHANGE_TIMING = {
  duration: CLEAR_CHANGE_MS,
  delay: CLEAR_LEAD_MS,
  easing: "ease-in-out",
  fill: "both",
} as const satisfies KeyframeAnimationOptions;

/** `transition-*` で完成の姿へ替える物に付け、`animateClearChange` と同時に変える。 */
export const clearChangeTransitionStyle = {
  transitionDelay: `${CLEAR_CHANGE_TIMING.delay}ms`,
  transitionDuration: `${CLEAR_CHANGE_TIMING.duration}ms`,
  transitionTimingFunction: CLEAR_CHANGE_TIMING.easing,
} as const;

/**
 * 完成した盤の1つの物を、最後の姿へ変える。どの物も同じ時刻に始まって同じ時刻に終わるので、盤全体が1回だけ変わって見える。
 * 変えるのは濃さか色だけにし、位置は、完成の姿の置き場所へ寄せる字だけで変える。動かせない環境では空の並びを返す。
 */
export function animateClearChange(
  element: Element | null | undefined,
  from: Keyframe,
  to: Keyframe,
): Animation[] {
  return typeof element?.animate === "function"
    ? [element.animate([from, to], CLEAR_CHANGE_TIMING)]
    : [];
}
