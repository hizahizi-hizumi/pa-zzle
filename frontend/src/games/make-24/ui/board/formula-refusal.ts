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

const reducedMotionKeyframes = {
  formula: [{ opacity: 0.3 }, { opacity: 0.3, offset: 0.6 }, { opacity: 1 }],
  // ボタンを薄くすると下の受け皿が透けて、使い終えた数に見える。
  key: [
    { boxShadow: "inset 0 0 0 4px var(--play-line-color)" },
    { boxShadow: "inset 0 0 0 4px var(--play-line-color)", offset: 0.6 },
    { boxShadow: "inset 0 0 0 4px transparent" },
  ],
} as const satisfies Record<string, Keyframe[]>;

/** 入らなかったことを、式と押したボタンの揺れで返す。動きを減らす設定では、短く、式を薄くし、ボタンの縁を太くする。 */
export function showFormulaRefusal(
  element: Element | null | undefined,
  target: keyof typeof refusalShakeOffsetsPx,
): void {
  if (prefersReducedMotion()) {
    element?.animate?.([...reducedMotionKeyframes[target]], {
      duration: REFUSAL_BLINK_MS,
    });
    return;
  }
  playRejectionShake(
    element,
    refusalShakeOffsetsPx[target].map((x) => ({
      transform: `translateX(${x}px)`,
      // 縁を重ねて並べた隣のボタンに、揺れているボタンを隠させない。
      zIndex: 1,
    })),
    { durationMs: REFUSAL_SHAKE_MS, easing: MOTION_EASING.standard },
  );
}
