import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

const REFUSAL_SHAKE_MS = 360;
const REFUSAL_BLINK_MS = 400;

const refusalShakeOffsetsPx = {
  formula: [0, -14, 13, -10, 7, -3, 0],
  key: [0, -12, 11, -8, 5, -2, 0],
} as const;

/** 入らなかったことを、式と押したボタンの揺れで返す。動きを減らす設定では、短く薄くする。 */
export function showFormulaRefusal(
  element: Element | null | undefined,
  target: keyof typeof refusalShakeOffsetsPx,
): void {
  if (prefersReducedMotion()) {
    element?.animate?.(
      [{ opacity: 0.3 }, { opacity: 0.3, offset: 0.6 }, { opacity: 1 }],
      { duration: REFUSAL_BLINK_MS },
    );
    return;
  }
  playRejectionShake(
    element,
    refusalShakeOffsetsPx[target].map((x) => ({
      transform: `translateX(${x}px)`,
    })),
    { durationMs: REFUSAL_SHAKE_MS, easing: MOTION_EASING.standard },
  );
}
