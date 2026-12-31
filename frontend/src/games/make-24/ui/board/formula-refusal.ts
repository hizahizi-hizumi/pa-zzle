import { playRefusalNudge, prefersReducedMotion } from "@/lib/motion";

const REFUSAL_DIM_MS = 400;

const dimKeyframes: Keyframe[] = [
  { opacity: 0.3 },
  { opacity: 0.3, offset: 0.6 },
  { opacity: 1 },
];

/** 入らなかったことを、式の動きで返す。動きを減らす設定では、短く式を薄くする。 */
export function showFormulaRefusal(formula: Element | null): void {
  if (prefersReducedMotion()) {
    formula?.animate?.(dimKeyframes, { duration: REFUSAL_DIM_MS });
    return;
  }
  playRefusalNudge(formula);
}
