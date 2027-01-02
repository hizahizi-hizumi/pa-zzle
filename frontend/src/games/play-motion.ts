/** 最後の1手が盤に落ち着いてから、完成の演出を始めるまで。 */
export const CLEAR_LEAD_MS = 320;
/** 完成した盤が、答えだけの姿へ変わるまで。盤全体が1回だけ、同時に変わる。 */
const CLEAR_CHANGE_MS = 700;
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

/** 最後の1手を打ってから、盤が変わり終わるまで。 */
export const CLEAR_CHANGE_END_MS = CLEAR_LEAD_MS + CLEAR_CHANGE_MS;

/** 完成した盤から消す物を薄くする。どの物も同じ時刻に始まって同じ時刻に終わる。動かせない環境では空の並びを返す。 */
export function animateClearVanish(
  element: Element | null | undefined,
  lastMoveDelayMs = 0,
): Animation[] {
  return typeof element?.animate === "function"
    ? [
        element.animate([{ opacity: 1 }, { opacity: 0 }], {
          ...CLEAR_CHANGE_TIMING,
          delay: lastMoveDelayMs + CLEAR_CHANGE_TIMING.delay,
        }),
      ]
    : [];
}

/** 盤の上の物が動いて止まる緩急。触れた瞬間に速く動き出し、弾まずに静かに止まる。 */
export const PIECE_EASING = "cubic-bezier(0.2, 0, 0, 1)";
/** 盤の上の物が、隣のマスのような近い所へ動いて止まるまで。 */
export const PIECE_MOVE_MS = 220;

/** 完成の変化が、最後に触れた所から盤のいちばん遠い所へ届くまで。盤の大きさによらず同じにする。 */
export const CLEAR_SPREAD_MS = 600;
/** 変化が届いた物が、変わり終わるまで。 */
export const CLEAR_PART_MS = 260;
/** 最後の1手を打ってから、いちばん遠い物が変わり終わるまで。 */
export const CLEAR_SPREAD_END_MS =
  CLEAR_LEAD_MS + CLEAR_SPREAD_MS + CLEAR_PART_MS;

/** 最後に触れた所から `distance` 離れた物が変わり始める時刻。 */
export function getClearSpreadDelayMs(
  distance: number,
  farthest: number,
): number {
  return (
    CLEAR_LEAD_MS +
    (farthest === 0 ? 0 : (distance / farthest) * CLEAR_SPREAD_MS)
  );
}
